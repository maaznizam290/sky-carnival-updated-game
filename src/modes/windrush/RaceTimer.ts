export class RaceTimer {
  countdownSeconds: number;
  elapsedSeconds = 0;
  started = false;
  finished = false;

  constructor(initialCountdown = 2.4) {
    this.countdownSeconds = initialCountdown;
  }

  step(dt: number): { justStarted: boolean } {
    if (this.finished) return { justStarted: false };
    if (!this.started) {
      this.countdownSeconds = Math.max(0, this.countdownSeconds - dt);
      if (this.countdownSeconds <= 0) {
        this.started = true;
        return { justStarted: true };
      }
      return { justStarted: false };
    }
    this.elapsedSeconds += dt;
    return { justStarted: false };
  }

  finish(): number {
    this.finished = true;
    return Number(this.elapsedSeconds.toFixed(2));
  }
}
