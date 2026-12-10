import { PlaygroundDiscoverySave, PlaygroundZoneId } from '../../types/modes';

const DISCOVERY_STORAGE_KEY = 'sky_islands_freeplay_discovery_v1';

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

function defaultSave(): PlaygroundDiscoverySave {
  return {
    discoveredZones: [],
    discoveredCreatures: [],
    collectedTreasures: [],
    mushroomBounces: 0,
    balloonsPopped: 0,
    windmillsSpun: 0,
    slidesRidden: 0,
  };
}

export class DiscoveryRepository {
  load(): PlaygroundDiscoverySave {
    const base = defaultSave();
    try {
      const raw = getStorage().getItem(DISCOVERY_STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw) as Partial<PlaygroundDiscoverySave>;
      return {
        discoveredZones: Array.isArray(parsed.discoveredZones) ? parsed.discoveredZones : [],
        discoveredCreatures: Array.isArray(parsed.discoveredCreatures)
          ? parsed.discoveredCreatures
          : [],
        collectedTreasures: Array.isArray(parsed.collectedTreasures)
          ? parsed.collectedTreasures
          : [],
        mushroomBounces: Number(parsed.mushroomBounces ?? 0),
        balloonsPopped: Number(parsed.balloonsPopped ?? 0),
        windmillsSpun: Number(parsed.windmillsSpun ?? 0),
        slidesRidden: Number(parsed.slidesRidden ?? 0),
      };
    } catch {
      return base;
    }
  }

  markZoneDiscovered(zoneId: PlaygroundZoneId): { save: PlaygroundDiscoverySave; isNew: boolean } {
    const save = this.load();
    const isNew = !save.discoveredZones.includes(zoneId);
    if (isNew) {
      save.discoveredZones.push(zoneId);
      this.persist(save);
    }
    return { save, isNew };
  }

  markCreatureDiscovered(creatureId: string): {
    save: PlaygroundDiscoverySave;
    isNew: boolean;
  } {
    const save = this.load();
    const isNew = !save.discoveredCreatures.includes(creatureId);
    if (isNew) {
      save.discoveredCreatures.push(creatureId);
      this.persist(save);
    }
    return { save, isNew };
  }

  markTreasureCollected(treasureId: string): {
    save: PlaygroundDiscoverySave;
    isNew: boolean;
  } {
    const save = this.load();
    const isNew = !save.collectedTreasures.includes(treasureId);
    if (isNew) {
      save.collectedTreasures.push(treasureId);
      this.persist(save);
    }
    return { save, isNew };
  }

  incrementCounter(
    key: 'mushroomBounces' | 'balloonsPopped' | 'windmillsSpun' | 'slidesRidden'
  ): PlaygroundDiscoverySave {
    const save = this.load();
    save[key] += 1;
    this.persist(save);
    return save;
  }

  resetForTests(): PlaygroundDiscoverySave {
    const fresh = defaultSave();
    this.persist(fresh);
    return fresh;
  }

  private persist(save: PlaygroundDiscoverySave): void {
    try {
      getStorage().setItem(DISCOVERY_STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore quota
    }
  }
}

export const discoveryRepository = new DiscoveryRepository();
