import { ActivityId, BuildableObject } from '../types/carnival';

const SANDBOX_KEY = 'sky_islands_skybuilder_sandbox_v1';

type SandboxMap = Partial<Record<ActivityId, BuildableObject[]>>;

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export class ConstructionRepository {
  private memoryFallback: SandboxMap = {};

  loadSandbox(activityId: ActivityId): BuildableObject[] {
    const store = getStorage();
    if (!store) {
      return this.clone(this.memoryFallback[activityId] ?? []);
    }
    try {
      const raw = store.getItem(SANDBOX_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as SandboxMap;
      const list = parsed[activityId];
      return Array.isArray(list) ? this.clone(list) : [];
    } catch {
      return [];
    }
  }

  saveSandbox(activityId: ActivityId, objects: BuildableObject[]): void {
    const cloned = this.clone(objects);
    this.memoryFallback[activityId] = cloned;
    const store = getStorage();
    if (!store) return;
    try {
      const raw = store.getItem(SANDBOX_KEY);
      const map: SandboxMap = raw ? (JSON.parse(raw) as SandboxMap) : {};
      map[activityId] = cloned;
      store.setItem(SANDBOX_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors
    }
  }

  clearSandbox(activityId: ActivityId): void {
    delete this.memoryFallback[activityId];
    const store = getStorage();
    if (!store) return;
    try {
      const raw = store.getItem(SANDBOX_KEY);
      if (!raw) return;
      const map = JSON.parse(raw) as SandboxMap;
      delete map[activityId];
      store.setItem(SANDBOX_KEY, JSON.stringify(map));
    } catch {
      // Ignore
    }
  }

  private clone(objects: BuildableObject[]): BuildableObject[] {
    return JSON.parse(JSON.stringify(objects)) as BuildableObject[];
  }
}

export const constructionRepository = new ConstructionRepository();
