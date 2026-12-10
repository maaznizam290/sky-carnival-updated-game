import { BuildToolType, ConstructionAllowance } from '../types/carnival';

export class ToolInventory {
  private maxAllowance: ConstructionAllowance;
  private used: ConstructionAllowance = {
    cloud_bridge: 0,
    rope_ladder: 0,
    bounce_pad: 0,
  };

  constructor(allowance: ConstructionAllowance, isFreeBuild: boolean) {
    this.maxAllowance = isFreeBuild
      ? { cloud_bridge: 8, rope_ladder: 8, bounce_pad: 8 }
      : { ...allowance };
  }

  getRemaining(tool: BuildToolType): number {
    return Math.max(0, this.maxAllowance[tool] - this.used[tool]);
  }

  hasAvailable(tool: BuildToolType): boolean {
    return this.getRemaining(tool) > 0;
  }

  consume(tool: BuildToolType): boolean {
    if (!this.hasAvailable(tool)) return false;
    this.used[tool] += 1;
    return true;
  }

  refund(tool: BuildToolType): void {
    this.used[tool] = Math.max(0, this.used[tool] - 1);
  }

  resetUsage(): void {
    this.used = { cloud_bridge: 0, rope_ladder: 0, bounce_pad: 0 };
  }

  getRemainingSnapshot(): ConstructionAllowance {
    return {
      cloud_bridge: this.getRemaining('cloud_bridge'),
      rope_ladder: this.getRemaining('rope_ladder'),
      bounce_pad: this.getRemaining('bounce_pad'),
    };
  }

  getUsedSnapshot(): ConstructionAllowance {
    return { ...this.used };
  }
}
