import { WorkshopDesign, WorkshopObject, WorkshopTemplateId } from '../../types/modes';
import { getWorkshopTemplate } from './IslandTemplates';

const STORAGE_KEY = 'sky_islands_workshop_designs_v1';

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
}

const memoryFallback = new MemoryStorage();

function getStorage(): Storage | MemoryStorage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage restriction
  }
  return memoryFallback;
}

function cloneObjects(objs: WorkshopObject[]): WorkshopObject[] {
  return objs.map((o) => ({
    ...o,
    pos: { ...o.pos },
  }));
}

function createInitialStarterDesigns(): WorkshopDesign[] {
  const now = Date.now();
  const tpl = getWorkshopTemplate('archipelago_starter');
  return [
    {
      id: 'design_starter_park',
      name: 'My First Sky Park',
      templateId: 'archipelago_starter',
      objects: cloneObjects(tpl.starterObjects),
      createdAt: now - 1000 * 60 * 30,
      lastModified: now - 1000 * 60 * 30,
    },
  ];
}

export class SavedDesignRepository {
  listDesigns(): WorkshopDesign[] {
    try {
      const raw = getStorage().getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = createInitialStarterDesigns();
        this.persistAll(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw) as WorkshopDesign[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        const seeded = createInitialStarterDesigns();
        this.persistAll(seeded);
        return seeded;
      }
      return parsed.sort((a, b) => b.lastModified - a.lastModified);
    } catch {
      const seeded = createInitialStarterDesigns();
      return seeded;
    }
  }

  getDesign(id: string): WorkshopDesign | null {
    return this.listDesigns().find((d) => d.id === id) ?? null;
  }

  createDesign(name: string, templateId: WorkshopTemplateId): WorkshopDesign {
    const tpl = getWorkshopTemplate(templateId);
    const now = Date.now();
    const design: WorkshopDesign = {
      id: `design_${now}_${Math.floor(Math.random() * 10000)}`,
      name: name.trim() || `${tpl.name} Custom`,
      templateId,
      objects: cloneObjects(tpl.starterObjects),
      createdAt: now,
      lastModified: now,
    };
    const all = this.listDesigns();
    all.unshift(design);
    this.persistAll(all);
    return design;
  }

  saveDesign(design: WorkshopDesign): WorkshopDesign {
    const all = this.listDesigns();
    const updated: WorkshopDesign = {
      ...design,
      objects: cloneObjects(design.objects),
      lastModified: Date.now(),
    };
    const idx = all.findIndex((d) => d.id === updated.id);
    if (idx >= 0) {
      all[idx] = updated;
    } else {
      all.unshift(updated);
    }
    this.persistAll(all);
    return updated;
  }

  renameDesign(id: string, newName: string): WorkshopDesign | null {
    const trimmed = newName.trim();
    if (!trimmed) return null;
    const all = this.listDesigns();
    const target = all.find((d) => d.id === id);
    if (!target) return null;
    target.name = trimmed;
    target.lastModified = Date.now();
    this.persistAll(all);
    return target;
  }

  duplicateDesign(id: string): WorkshopDesign | null {
    const src = this.getDesign(id);
    if (!src) return null;
    const now = Date.now();
    const copy: WorkshopDesign = {
      id: `design_${now}_${Math.floor(Math.random() * 10000)}`,
      name: `${src.name} Copy`,
      templateId: src.templateId,
      objects: cloneObjects(src.objects),
      createdAt: now,
      lastModified: now,
    };
    const all = this.listDesigns();
    all.unshift(copy);
    this.persistAll(all);
    return copy;
  }

  deleteDesign(id: string): WorkshopDesign[] {
    let all = this.listDesigns().filter((d) => d.id !== id);
    if (all.length === 0) {
      all = createInitialStarterDesigns();
    }
    this.persistAll(all);
    return all;
  }

  resetDesign(id: string): WorkshopDesign | null {
    const all = this.listDesigns();
    const target = all.find((d) => d.id === id);
    if (!target) return null;
    const tpl = getWorkshopTemplate(target.templateId);
    target.objects = cloneObjects(tpl.starterObjects);
    target.lastModified = Date.now();
    this.persistAll(all);
    return target;
  }

  clearAllForTests(): void {
    getStorage().setItem(STORAGE_KEY, JSON.stringify(createInitialStarterDesigns()));
  }

  private persistAll(designs: WorkshopDesign[]): void {
    try {
      getStorage().setItem(STORAGE_KEY, JSON.stringify(designs));
    } catch {
      // Ignore quota errors
    }
  }
}

export const savedDesignRepository = new SavedDesignRepository();
