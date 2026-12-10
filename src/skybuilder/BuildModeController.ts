import {
  ActivityDef,
  AnchorRuntime,
  BuildableObject,
  BuildModeHudState,
  BuildToolType,
  GameMode,
  PlacementPreviewState,
  Vec3,
} from '../types/carnival';
import { PlacementValidator } from './PlacementValidator';
import { ToolInventory } from './ToolInventory';

export class BuildModeController {
  readonly validator = new PlacementValidator();
  readonly inventory: ToolInventory;
  readonly anchors: AnchorRuntime[];
  readonly constructedObjects: BuildableObject[] = [];

  private active = false;
  private selectedTool: BuildToolType | null = null;
  private firstAnchorId: string | null = null;
  private secondAnchorId: string | null = null;
  private targetSocketId: string | null = null;
  private bounceRotY = Math.PI;
  private preview: PlacementPreviewState | null = null;
  private idCounter = 1;
  private readonly defaultTip: string;
  private readonly isFreeBuild: boolean;

  constructor(activity: ActivityDef, mode: GameMode, initialObjects: BuildableObject[] = []) {
    this.isFreeBuild = mode === 'free_build';
    this.inventory = new ToolInventory(activity.constructionAllowance, this.isFreeBuild);
    this.defaultTip = activity.builderTip;
    this.anchors = activity.anchors.map((def) => ({
      def,
      occupiedByObjectId: null,
    }));

    // Restore saved sandbox objects if provided
    for (const obj of initialObjects) {
      this.restoreObject(obj);
    }
  }

  private nextId = (): string => {
    const id = `sb_${this.idCounter++}`;
    return id;
  };

  private restoreObject(obj: BuildableObject): void {
    if (!this.inventory.consume(obj.tool)) return;
    const copy = JSON.parse(JSON.stringify(obj)) as BuildableObject;
    copy.buildAnimProgress = 1;
    this.constructedObjects.push(copy);
    if (copy.tool === 'cloud_bridge') {
      this.setAnchorOccupied(copy.startAnchorId, copy.id);
      this.setAnchorOccupied(copy.endAnchorId, copy.id);
    } else if (copy.tool === 'rope_ladder') {
      this.setAnchorOccupied(copy.bottomAnchorId, copy.id);
      this.setAnchorOccupied(copy.topAnchorId, copy.id);
    } else {
      this.setAnchorOccupied(copy.anchorId, copy.id);
    }
  }

  isActive(): boolean {
    return this.active;
  }

  getSelectedTool(): BuildToolType | null {
    return this.selectedTool;
  }

  getPreview(): PlacementPreviewState | null {
    return this.preview;
  }

  enterBuildMode(tool?: BuildToolType): void {
    this.active = true;
    if (tool) {
      this.selectTool(tool);
    } else if (!this.selectedTool) {
      const firstAvail = (['cloud_bridge', 'rope_ladder', 'bounce_pad'] as BuildToolType[]).find(
        (t) => this.inventory.hasAvailable(t)
      );
      if (firstAvail) {
        this.selectTool(firstAvail);
      }
    }
  }

  exitBuildMode(): void {
    this.active = false;
    this.clearSelection();
  }

  selectTool(
    tool: BuildToolType,
    platforms: ActivityDef['platforms'] = [],
    unlockedIds: Set<string> = new Set(),
    playerPos?: Vec3
  ): void {
    this.active = true;
    this.selectedTool = tool;
    this.clearSelection();
    if (playerPos) {
      this.autoSelectNearestCompatibleAnchor(playerPos, platforms, unlockedIds);
    } else {
      this.refreshPreview(platforms, unlockedIds);
    }
  }

  clearSelection(): void {
    this.firstAnchorId = null;
    this.secondAnchorId = null;
    this.targetSocketId = null;
    this.preview = null;
  }

  cancelPreview(): void {
    this.clearSelection();
    this.selectedTool = null;
    this.active = false;
  }

  selectAnchor(
    anchorId: string,
    platforms: ActivityDef['platforms'],
    unlockedIds: Set<string>
  ): boolean {
    const anchor = this.anchors.find((a) => a.def.id === anchorId);
    if (!anchor || !this.selectedTool) return false;

    if (!anchor.def.compatibleTools.includes(this.selectedTool)) {
      this.refreshPreview(platforms, unlockedIds);
      if (this.preview) {
        this.preview = {
          ...this.preview,
          valid: false,
          reason: `Anchor is not compatible with ${this.formatToolName(this.selectedTool)}.`,
        };
      }
      return false;
    }

    if (this.selectedTool === 'bounce_pad') {
      this.targetSocketId = anchor.def.id;
      this.bounceRotY = anchor.def.defaultRotY ?? Math.PI;
      this.refreshPreview(platforms, unlockedIds);
      return true;
    }

    // Two-point tools: Cloud Bridge or Rope Ladder
    if (!this.firstAnchorId || this.firstAnchorId === anchorId) {
      this.firstAnchorId = anchorId;
      this.secondAnchorId = null;
      // Smart auto-pair if only one valid partner is in range and unoccupied
      const candidatePartner = this.findBestPartnerAnchor(anchor, this.selectedTool);
      if (candidatePartner) {
        this.secondAnchorId = candidatePartner.def.id;
      }
    } else {
      this.secondAnchorId = anchorId;
    }

    this.refreshPreview(platforms, unlockedIds);
    return true;
  }

  autoSelectNearestCompatibleAnchor(
    playerPos: Vec3,
    platforms: ActivityDef['platforms'],
    unlockedIds: Set<string>
  ): boolean {
    if (!this.selectedTool) return false;
    const tool = this.selectedTool;
    const candidates = this.anchors
      .filter((a) => !a.occupiedByObjectId && a.def.compatibleTools.includes(tool))
      .sort(
        (a, b) =>
          Math.hypot(a.def.pos.x - playerPos.x, a.def.pos.y - playerPos.y, a.def.pos.z - playerPos.z) -
          Math.hypot(b.def.pos.x - playerPos.x, b.def.pos.y - playerPos.y, b.def.pos.z - playerPos.z)
      );
    if (candidates.length === 0) {
      this.refreshPreview(platforms, unlockedIds);
      return false;
    }
    return this.selectAnchor(candidates[0].def.id, platforms, unlockedIds);
  }

  rotateBouncePad(
    deltaRad: number,
    platforms: ActivityDef['platforms'],
    unlockedIds: Set<string>
  ): void {
    this.bounceRotY += deltaRad;
    this.refreshPreview(platforms, unlockedIds);
  }

  refreshPreview(platforms: ActivityDef['platforms'], unlockedIds: Set<string>): void {
    if (!this.selectedTool) {
      this.preview = null;
      return;
    }
    if (this.selectedTool === 'cloud_bridge') {
      const a = this.anchors.find((x) => x.def.id === this.firstAnchorId) ?? null;
      const b = this.anchors.find((x) => x.def.id === this.secondAnchorId) ?? null;
      this.preview = this.validator.validateCloudBridge(
        a,
        b,
        platforms,
        unlockedIds,
        this.nextId
      );
    } else if (this.selectedTool === 'rope_ladder') {
      const a = this.anchors.find((x) => x.def.id === this.firstAnchorId) ?? null;
      const b = this.anchors.find((x) => x.def.id === this.secondAnchorId) ?? null;
      this.preview = this.validator.validateRopeLadder(a, b, this.nextId);
    } else {
      const sock = this.anchors.find((x) => x.def.id === this.targetSocketId) ?? null;
      this.preview = this.validator.validateBouncePad(
        sock,
        this.bounceRotY,
        platforms,
        unlockedIds,
        this.nextId
      );
    }
  }

  confirmBuild(
    platforms: ActivityDef['platforms'],
    unlockedIds: Set<string>
  ): BuildableObject | null {
    this.refreshPreview(platforms, unlockedIds);
    if (!this.preview || !this.preview.valid || !this.preview.previewObject) {
      return null;
    }
    const obj = this.preview.previewObject;
    if (!this.inventory.consume(obj.tool)) {
      this.preview = {
        ...this.preview,
        valid: false,
        reason: `No ${this.formatToolName(obj.tool)} allowance left—dismantle an existing one to reuse!`,
      };
      return null;
    }

    obj.buildAnimProgress = 0;
    this.constructedObjects.push(obj);

    if (obj.tool === 'cloud_bridge') {
      this.setAnchorOccupied(obj.startAnchorId, obj.id);
      this.setAnchorOccupied(obj.endAnchorId, obj.id);
    } else if (obj.tool === 'rope_ladder') {
      this.setAnchorOccupied(obj.bottomAnchorId, obj.id);
      this.setAnchorOccupied(obj.topAnchorId, obj.id);
    } else {
      this.setAnchorOccupied(obj.anchorId, obj.id);
    }

    this.clearSelection();
    if (!this.isFreeBuild) {
      this.active = false;
      this.selectedTool = null;
    } else {
      this.refreshPreview(platforms, unlockedIds);
    }
    return obj;
  }

  dismantle(objectId: string): BuildableObject | null {
    const idx = this.constructedObjects.findIndex((o) => o.id === objectId);
    if (idx === -1) return null;
    const [removed] = this.constructedObjects.splice(idx, 1);
    this.inventory.refund(removed.tool);
    for (const a of this.anchors) {
      if (a.occupiedByObjectId === removed.id) {
        a.occupiedByObjectId = null;
      }
    }
    return removed;
  }

  undoLast(): BuildableObject | null {
    const last = this.constructedObjects[this.constructedObjects.length - 1];
    if (!last) return null;
    return this.dismantle(last.id);
  }

  resetAll(): void {
    this.constructedObjects.length = 0;
    this.inventory.resetUsage();
    for (const a of this.anchors) {
      a.occupiedByObjectId = null;
    }
    this.clearSelection();
  }

  findNearestDismantleId(playerPos: Vec3, maxDist = 4.5): string | null {
    let bestId: string | null = null;
    let bestD = maxDist;
    for (const obj of this.constructedObjects) {
      let d = Infinity;
      if (obj.tool === 'cloud_bridge') {
        const dStart = Math.hypot(
          playerPos.x - obj.startPos.x,
          playerPos.y - obj.startPos.y,
          playerPos.z - obj.startPos.z
        );
        const dEnd = Math.hypot(
          playerPos.x - obj.endPos.x,
          playerPos.y - obj.endPos.y,
          playerPos.z - obj.endPos.z
        );
        const mx = (obj.startPos.x + obj.endPos.x) * 0.5;
        const my = (obj.startPos.y + obj.endPos.y) * 0.5;
        const mz = (obj.startPos.z + obj.endPos.z) * 0.5;
        const dMid = Math.hypot(playerPos.x - mx, playerPos.y - my, playerPos.z - mz);
        d = Math.min(dStart, dEnd, dMid);
      } else if (obj.tool === 'rope_ladder') {
        const dBot = Math.hypot(
          playerPos.x - obj.bottomPos.x,
          playerPos.y - obj.bottomPos.y,
          playerPos.z - obj.bottomPos.z
        );
        const dTop = Math.hypot(
          playerPos.x - obj.topPos.x,
          playerPos.y - obj.topPos.y,
          playerPos.z - obj.topPos.z
        );
        d = Math.min(dBot, dTop);
      } else {
        d = Math.hypot(
          playerPos.x - obj.pos.x,
          playerPos.y - obj.pos.y,
          playerPos.z - obj.pos.z
        );
      }
      if (d < bestD) {
        bestD = d;
        bestId = obj.id;
      }
    }
    return bestId;
  }

  stepAnimations(dt: number): void {
    for (const obj of this.constructedObjects) {
      if (obj.buildAnimProgress < 1) {
        obj.buildAnimProgress = Math.min(1, obj.buildAnimProgress + dt * 2.4);
      }
      if (obj.tool === 'bounce_pad' && obj.bounceSquashTimer > 0) {
        obj.bounceSquashTimer = Math.max(0, obj.bounceSquashTimer - dt);
      }
    }
  }

  getHudState(playerPos: Vec3): BuildModeHudState {
    return {
      active: this.active,
      selectedTool: this.selectedTool,
      allowance: this.inventory.getRemainingSnapshot(),
      used: this.inventory.getUsedSnapshot(),
      previewValid: this.preview?.valid ?? false,
      previewReason:
        this.preview?.reason ??
        (this.selectedTool
          ? `Select a glowing anchor for ${this.formatToolName(this.selectedTool)}.`
          : this.defaultTip),
      selectedStartAnchorId: this.firstAnchorId,
      selectedEndAnchorId: this.secondAnchorId,
      selectedTargetAnchorId: this.targetSocketId,
      canConfirm: Boolean(
        this.preview?.valid &&
          this.selectedTool &&
          this.inventory.hasAvailable(this.selectedTool)
      ),
      canUndo: this.constructedObjects.length > 0,
      constructedCount: this.constructedObjects.length,
      nearDismantleId: this.findNearestDismantleId(playerPos),
      tipText: this.getContextualTip(),
    };
  }

  private getContextualTip(): string {
    if (!this.selectedTool) return this.defaultTip;
    if (this.selectedTool === 'cloud_bridge') {
      return 'Tap two glowing Bridge Anchors (or press Nearest) to span a sky gap.';
    }
    if (this.selectedTool === 'rope_ladder') {
      return 'Connect a Lower & Upper Ladder Anchor to climb cliffside platforms.';
    }
    return 'Pick a Bounce Socket and rotate the launch arc onto a distant island!';
  }

  private findBestPartnerAnchor(
    anchor: AnchorRuntime,
    tool: BuildToolType
  ): AnchorRuntime | null {
    const candidates = this.anchors.filter(
      (a) =>
        a.def.id !== anchor.def.id &&
        !a.occupiedByObjectId &&
        a.def.compatibleTools.includes(tool)
    );
    if (candidates.length === 0) return null;

    // Sort by 3D distance within maxSpanOrHeight
    const validDist = candidates
      .map((c) => ({
        anchor: c,
        dist: Math.hypot(
          c.def.pos.x - anchor.def.pos.x,
          c.def.pos.y - anchor.def.pos.y,
          c.def.pos.z - anchor.def.pos.z
        ),
      }))
      .filter((x) => x.dist <= Math.min(anchor.def.maxSpanOrHeight, x.anchor.def.maxSpanOrHeight))
      .sort((a, b) => a.dist - b.dist);

    return validDist.length > 0 ? validDist[0].anchor : null;
  }

  private setAnchorOccupied(anchorId: string, objectId: string): void {
    const a = this.anchors.find((x) => x.def.id === anchorId);
    if (a) a.occupiedByObjectId = objectId;
  }

  private formatToolName(tool: BuildToolType): string {
    if (tool === 'cloud_bridge') return 'Cloud Bridge';
    if (tool === 'rope_ladder') return 'Rope Ladder';
    return 'Bounce Pad';
  }
}
