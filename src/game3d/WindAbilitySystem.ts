export interface WindAbilityState {
  gustCooldown: number;
  gustMaxCooldown: number;
  gustFlashTimer: number;
  windJumpReady: boolean;
  windJumpCooldown: number;
  windJumpMaxCooldown: number;
  pullActive: boolean;
}

export class WindAbilitySystem {
  readonly state: WindAbilityState = {
    gustCooldown: 0,
    gustMaxCooldown: 0.55,
    gustFlashTimer: 0,
    windJumpReady: true,
    windJumpCooldown: 0,
    windJumpMaxCooldown: 1.4,
    pullActive: false,
  };

  reset(): void {
    this.state.gustCooldown = 0;
    this.state.gustFlashTimer = 0;
    this.state.windJumpReady = true;
    this.state.windJumpCooldown = 0;
    this.state.pullActive = false;
  }

  update(dt: number, isGrounded: boolean): void {
    if (this.state.gustCooldown > 0) {
      this.state.gustCooldown = Math.max(0, this.state.gustCooldown - dt);
    }
    if (this.state.gustFlashTimer > 0) {
      this.state.gustFlashTimer = Math.max(0, this.state.gustFlashTimer - dt);
    }
    if (this.state.windJumpCooldown > 0) {
      this.state.windJumpCooldown = Math.max(0, this.state.windJumpCooldown - dt);
      if (this.state.windJumpCooldown === 0) {
        this.state.windJumpReady = true;
      }
    }
    if (isGrounded) {
      this.state.windJumpReady = true;
      this.state.windJumpCooldown = 0;
    }
  }

  triggerGustBlast(): boolean {
    if (this.state.gustCooldown > 0) return false;
    this.state.gustCooldown = this.state.gustMaxCooldown;
    this.state.gustFlashTimer = 0.28;
    return true;
  }

  triggerWindJump(): boolean {
    if (!this.state.windJumpReady) return false;
    this.state.windJumpReady = false;
    this.state.windJumpCooldown = this.state.windJumpMaxCooldown;
    return true;
  }

  refreshWindJump(): void {
    this.state.windJumpReady = true;
    this.state.windJumpCooldown = 0;
  }

  setPullActive(active: boolean): void {
    this.state.pullActive = active;
  }

  getGustCooldownRatio(): number {
    if (this.state.gustMaxCooldown <= 0) return 1;
    return 1 - this.state.gustCooldown / this.state.gustMaxCooldown;
  }
}
