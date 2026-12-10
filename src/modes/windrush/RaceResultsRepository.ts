import { RaceCourseId, RaceCourseStats, RaceResult } from '../../types/modes';
import { medalRank } from './RaceTracks';

const RESULTS_STORAGE_KEY = 'sky_islands_windrush_results_v1';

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

type StatsRecord = Record<RaceCourseId, RaceCourseStats>;

function defaultStats(): StatsRecord {
  return {
    pinwheel_sprint: {
      courseId: 'pinwheel_sprint',
      bestTimeSeconds: null,
      bestMedal: 'none',
      racesCompleted: 0,
      bestTopSpeed: 0,
      lastPlayedAt: null,
    },
    balloon_rapids: {
      courseId: 'balloon_rapids',
      bestTimeSeconds: null,
      bestMedal: 'none',
      racesCompleted: 0,
      bestTopSpeed: 0,
      lastPlayedAt: null,
    },
    storm_circuit: {
      courseId: 'storm_circuit',
      bestTimeSeconds: null,
      bestMedal: 'none',
      racesCompleted: 0,
      bestTopSpeed: 0,
      lastPlayedAt: null,
    },
  };
}

export class RaceResultsRepository {
  loadAll(): StatsRecord {
    const base = defaultStats();
    try {
      const raw = getStorage().getItem(RESULTS_STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw) as Partial<StatsRecord>;
      return {
        pinwheel_sprint: { ...base.pinwheel_sprint, ...(parsed.pinwheel_sprint ?? {}) },
        balloon_rapids: { ...base.balloon_rapids, ...(parsed.balloon_rapids ?? {}) },
        storm_circuit: { ...base.storm_circuit, ...(parsed.storm_circuit ?? {}) },
      };
    } catch {
      return base;
    }
  }

  getCourseStats(courseId: RaceCourseId): RaceCourseStats {
    return this.loadAll()[courseId];
  }

  recordResult(result: RaceResult): StatsRecord {
    const all = this.loadAll();
    const prev = all[result.courseId];
    const bestTimeSeconds =
      prev.bestTimeSeconds === null
        ? result.finishTimeSeconds
        : Math.min(prev.bestTimeSeconds, result.finishTimeSeconds);
    const bestMedal =
      medalRank(result.medal) > medalRank(prev.bestMedal) ? result.medal : prev.bestMedal;

    all[result.courseId] = {
      courseId: result.courseId,
      bestTimeSeconds,
      bestMedal,
      racesCompleted: prev.racesCompleted + 1,
      bestTopSpeed: Math.max(prev.bestTopSpeed, result.topSpeedKmh),
      lastPlayedAt: Date.now(),
    };

    try {
      getStorage().setItem(RESULTS_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Ignore quota
    }
    return all;
  }

  resetForTests(): void {
    getStorage().setItem(RESULTS_STORAGE_KEY, JSON.stringify(defaultStats()));
  }
}

export const raceResultsRepository = new RaceResultsRepository();
