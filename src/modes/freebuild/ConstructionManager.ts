import { Vec3 } from '../../types/carnival';
import { WorkshopObject, WorkshopToolType } from '../../types/modes';
import { getWorkshopToolMeta } from './IslandTemplates';

export const DEFAULT_MAX_WORKSHOP_OBJECTS = 48;

interface HistorySnapshot {
  objects: WorkshopObject[];
  selectedId: string | null;
}

function cloneObj(o: WorkshopObject): WorkshopObject {
  return { ...o, pos: { ...o.pos } };
}

export class ConstructionManager {
  readonly maxObjects: number;
  selectedTool: WorkshopToolType = 'wooden_platform';
  selectedObjectId: string | null = null;
  cursorPos: Vec3 = { x: 0, y: 0, z: 0 };
  cursorRotY = 0;

  private objects: WorkshopObject[] = [];
  private undoStack: HistorySnapshot[] = [];
  private redoStack: HistorySnapshot[] = [];
  private idCounter = 1;

  constructor(initialObjects: WorkshopObject[] = [], maxObjects = DEFAULT_MAX_WORKSHOP_OBJECTS) {
    this.maxObjects = maxObjects;
    this.objects = initialObjects.map(cloneObj);
  }

  getObjects(): WorkshopObject[] {
    return this.objects;
  }

  getSelectedObject(): WorkshopObject | null {
    if (!this.selectedObjectId) return null;
    return this.objects.find((o) => o.id === this.selectedObjectId) ?? null;
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  selectTool(tool: WorkshopToolType): void {
    this.selectedTool = tool;
  }

  selectObject(id: string | null): void {
    this.selectedObjectId = id;
  }

  setCursor(pos: Vec3, snapGrid = true): void {
    if (snapGrid) {
      this.cursorPos = {
        x: Math.round(pos.x * 2) / 2,
        y: Math.round(pos.y * 4) / 4,
        z: Math.round(pos.z * 2) / 2,
      };
    } else {
      this.cursorPos = { ...pos };
    }
  }

  rotateCursor(deltaRad: number): void {
    this.cursorRotY = (this.cursorRotY + deltaRad + Math.PI * 4) % (Math.PI * 2);
  }

  validatePlacement(
    tool: WorkshopToolType,
    pos: Vec3,
    ignoreObjectId: string | null = null
  ): { valid: boolean; reason: string } {
    if (!ignoreObjectId && this.objects.length >= this.maxObjects) {
      return {
        valid: false,
        reason: `Workshop limit reached (${this.maxObjects} objects). Delete an object to place more.`,
      };
    }

    if (Math.abs(pos.x) > 52 || Math.abs(pos.z) > 52 || pos.y < -8 || pos.y > 32) {
      return {
        valid: false,
        reason: 'Outside Workshop build boundaries.',
      };
    }

    const meta = getWorkshopToolMeta(tool);
    for (const existing of this.objects) {
      if (existing.id === ignoreObjectId) continue;
      const exMeta = getWorkshopToolMeta(existing.tool);
      const horizDist = Math.hypot(existing.pos.x - pos.x, existing.pos.z - pos.z);
      const vertDist = Math.abs(existing.pos.y - pos.y);
      const minSep = Math.min(2.1, (meta.footprintRadius + exMeta.footprintRadius) * 0.45);
      if (horizDist < minSep && vertDist < 1.35) {
        return {
          valid: false,
          reason: `Too close to ${exMeta.label}. Move slightly or stack higher.`,
        };
      }
    }

    return { valid: true, reason: `Ready to place ${meta.label}` };
  }

  placeObject(
    pos: Vec3 = this.cursorPos,
    rotY: number = this.cursorRotY,
    tool: WorkshopToolType = this.selectedTool
  ): { ok: boolean; object?: WorkshopObject; reason: string } {
    const check = this.validatePlacement(tool, pos);
    if (!check.valid) {
      return { ok: false, reason: check.reason };
    }

    this.pushUndo();
    const meta = getWorkshopToolMeta(tool);
    const created: WorkshopObject = {
      id: `ws_${Date.now()}_${this.idCounter++}`,
      tool,
      pos: { ...pos },
      rotY,
      scale: 1,
      length: meta.defaultLength,
      height: meta.defaultHeight,
      color: meta.defaultColor,
    };
    this.objects.push(created);
    this.selectedObjectId = created.id;
    return { ok: true, object: created, reason: `Placed ${meta.label}!` };
  }

  rotateSelected(deltaRad: number): boolean {
    const obj = this.getSelectedObject();
    if (!obj) {
      this.rotateCursor(deltaRad);
      return true;
    }
    this.pushUndo();
    obj.rotY = (obj.rotY + deltaRad + Math.PI * 4) % (Math.PI * 2);
    return true;
  }

  moveSelected(dx: number, dy: number, dz: number): { ok: boolean; reason: string } {
    const obj = this.getSelectedObject();
    if (!obj) return { ok: false, reason: 'Select an object first' };
    const nextPos = {
      x: obj.pos.x + dx,
      y: obj.pos.y + dy,
      z: obj.pos.z + dz,
    };
    const check = this.validatePlacement(obj.tool, nextPos, obj.id);
    if (!check.valid) return { ok: false, reason: check.reason };
    this.pushUndo();
    obj.pos = nextPos;
    return { ok: true, reason: 'Moved object' };
  }

  duplicateSelected(): { ok: boolean; object?: WorkshopObject; reason: string } {
    const obj = this.getSelectedObject();
    if (!obj) return { ok: false, reason: 'Select an object to duplicate' };
    const offsetPos = {
      x: obj.pos.x + 3.2,
      y: obj.pos.y,
      z: obj.pos.z,
    };
    return this.placeObject(offsetPos, obj.rotY, obj.tool);
  }

  deleteSelected(): WorkshopObject | null {
    if (!this.selectedObjectId) return null;
    const idx = this.objects.findIndex((o) => o.id === this.selectedObjectId);
    if (idx < 0) return null;
    this.pushUndo();
    const [removed] = this.objects.splice(idx, 1);
    this.selectedObjectId =
      this.objects.length > 0 ? this.objects[this.objects.length - 1].id : null;
    return removed;
  }

  clearAll(): void {
    if (this.objects.length === 0) return;
    this.pushUndo();
    this.objects = [];
    this.selectedObjectId = null;
  }

  undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.redoStack.push({
      objects: this.objects.map(cloneObj),
      selectedId: this.selectedObjectId,
    });
    this.objects = prev.objects.map(cloneObj);
    this.selectedObjectId = prev.selectedId;
    return true;
  }

  redo(): boolean {
    const next = this.redoStack.pop();
    if (!next) return false;
    this.undoStack.push({
      objects: this.objects.map(cloneObj),
      selectedId: this.selectedObjectId,
    });
    this.objects = next.objects.map(cloneObj);
    this.selectedObjectId = next.selectedId;
    return true;
  }

  replaceAll(objects: WorkshopObject[]): void {
    this.undoStack = [];
    this.redoStack = [];
    this.objects = objects.map(cloneObj);
    this.selectedObjectId = null;
  }

  private pushUndo(): void {
    this.undoStack.push({
      objects: this.objects.map(cloneObj),
      selectedId: this.selectedObjectId,
    });
    if (this.undoStack.length > 35) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }
}
