export interface StuntEventResult {
  pointsAwarded: number;
  combo: number;
  label: string;
}

export class StuntScoringSystem {
  private combo = 1;
  private comboTimer = 0;
  private totalStuntPoints = 0;
  private maxCombo = 1;
  private lastLabel = '';
  private readonly comboDuration = 4.2;

  reset(): void {
    this.combo = 1;
    this.comboTimer = 0;
    this.totalStuntPoints = 0;
    this.maxCombo = 1;
    this.lastLabel = '';
  }

  update(dt: number): void {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }
  }

  registerStunt(label: string, basePoints: number): StuntEventResult {
    if (this.comboTimer > 0) {
      this.combo = Math.min(5, this.combo + 1);
    } else {
      this.combo = 1;
    }
    this.comboTimer = this.comboDuration;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const pointsAwarded = Math.round(basePoints * this.combo);
    this.totalStuntPoints += pointsAwarded;
    this.lastLabel = this.combo > 1 ? `${label} x${this.combo}!` : `${label}!`;

    return {
      pointsAwarded,
      combo: this.combo,
      label: this.lastLabel,
    };
  }

  getSnapshot(): {
    combo: number;
    totalStuntPoints: number;
    maxCombo: number;
    lastLabel: string;
  } {
    return {
      combo: this.combo,
      totalStuntPoints: this.totalStuntPoints,
      maxCombo: this.maxCombo,
      lastLabel: this.comboTimer > 0 ? this.lastLabel : '',
    };
  }
}
