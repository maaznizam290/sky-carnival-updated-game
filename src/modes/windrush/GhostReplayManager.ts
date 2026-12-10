import { GhostFrame } from '../../types/carnival';
import { RaceCourseId } from '../../types/modes';
import { getRaceCourse } from './RaceTracks';

const GHOST_STORAGE_KEY = 'sky_islands_windrush_ghosts_v1';

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
}

const mem = new MemoryStorage();

function getStorage(): Storage | MemoryStorage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage block
  }
  return mem;
}

type GhostMap = Partial<Record<RaceCourseId, { time: number; frames: GhostFrame[] }>>;

export class GhostReplayManager {
  loadGhost(courseId: RaceCourseId): { isPersonalGhost: boolean; time: number; frames: GhostFrame[] } {
    try {
      const raw = getStorage().getItem(GHOST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GhostMap;
        const entry = parsed[courseId];
        if (entry && Array.isArray(entry.frames) && entry.frames.length > 2) {
          return { isPersonalGhost: true, time: entry.time, frames: entry.frames };
        }
      }
    } catch {
      // Fall back to baseline target ghost
    }
    return this.buildBaselineTargetGhost(courseId);
  }

  saveBestGhost(courseId: RaceCourseId, timeSeconds: number, frames: GhostFrame[]): boolean {
    if (frames.length < 2) return false;
    let map: GhostMap = {};
    try {
      const raw = getStorage().getItem(GHOST_STORAGE_KEY);
      if (raw) map = JSON.parse(raw) as GhostMap;
    } catch {
      map = {};
    }
    const existing = map[courseId];
    if (existing && existing.time <= timeSeconds) {
      return false;
    }
    map[courseId] = { time: timeSeconds, frames: frames.slice(0, 700) };
    try {
      getStorage().setItem(GHOST_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Ignore quota
    }
    return true;
  }

  /**
   * Reliable checkpoint-interpolated baseline Silver-pace ghost so every player
   * has a crisp offline Ghost Rival even on their very first run.
   */
  buildBaselineTargetGhost(courseId: RaceCourseId): {
    isPersonalGhost: boolean;
    time: number;
    frames: GhostFrame[];
  } {
    const course = getRaceCourse(courseId);
    const waypoints = [course.spawnPos, ...course.checkpoints.map((c) => c.pos)];
    const targetTotalTime = course.silverTime * 0.96;
    const frames: GhostFrame[] = [];
    const totalSteps = 80;

    for (let i = 0; i <= totalSteps; i++) {
      const u = i / totalSteps;
      const scaled = u * (waypoints.length - 1);
      const idx = Math.min(waypoints.length - 2, Math.floor(scaled));
      const f = scaled - idx;
      const a = waypoints[idx];
      const b = waypoints[idx + 1];
      const x = a.x + (b.x - a.x) * f;
      const y = a.y + (b.y - a.y) * f + 0.35;
      const z = a.z + (b.z - a.z) * f;
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      frames.push({
        t: Number((u * targetTotalTime).toFixed(2)),
        x: Number(x.toFixed(2)),
        y: Number(y.toFixed(2)),
        z: Number(z.toFixed(2)),
        yaw: Number(yaw.toFixed(2)),
      });
    }
    return { isPersonalGhost: false, time: targetTotalTime, frames };
  }

  sampleAt(frames: GhostFrame[], timeSeconds: number): GhostFrame | null {
    if (frames.length === 0) return null;
    if (timeSeconds <= frames[0].t) return frames[0];
    const last = frames[frames.length - 1];
    if (timeSeconds >= last.t) return last;
    for (let i = 1; i < frames.length; i++) {
      if (frames[i].t >= timeSeconds) {
        const a = frames[i - 1];
        const b = frames[i];
        const span = Math.max(0.001, b.t - a.t);
        const u = (timeSeconds - a.t) / span;
        return {
          t: timeSeconds,
          x: a.x + (b.x - a.x) * u,
          y: a.y + (b.y - a.y) * u,
          z: a.z + (b.z - a.z) * u,
          yaw: a.yaw + (b.yaw - a.yaw) * u,
        };
      }
    }
    return last;
  }

  clearForTests(): void {
    getStorage().setItem(GHOST_STORAGE_KEY, JSON.stringify({}));
  }
}

export const ghostReplayManager = new GhostReplayManager();
