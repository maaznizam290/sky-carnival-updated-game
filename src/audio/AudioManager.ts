import { GameSettings } from '../types/carnival';

class AudioManagerImpl {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private platformMuted = false;
  private settings: GameSettings = {
    musicEnabled: true,
    sfxEnabled: true,
    musicVolume: 0.45,
    sfxVolume: 0.75,
    cameraSensitivity: 1.0,
    graphicsQuality: 'auto',
  };

  configure(settings: GameSettings): void {
    this.settings = { ...settings };
    if (!this.settings.musicEnabled || this.platformMuted) {
      this.stopMusic();
    }
  }

  setPlatformMute(muted: boolean): void {
    this.platformMuted = muted;
    if (muted) {
      this.stopMusic();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  startMusic(): void {
    if (
      this.platformMuted ||
      !this.settings.musicEnabled ||
      this.musicTimer !== null ||
      typeof window === 'undefined'
    ) {
      return;
    }
    // Cheerful carnival calliope-style arpeggio in C major / F major / G major
    const notes = [523.25, 659.25, 783.99, 1046.5, 880.0, 659.25, 783.99, 587.33];
    this.musicTimer = window.setInterval(() => {
      if (this.platformMuted || !this.settings.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const freq = notes[this.step % notes.length];
      this.step++;
      const vol = 0.045 * this.settings.musicVolume;
      if (vol <= 0.001) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    }, 320);
  }

  stopMusic(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainScale = 0.14
  ): void {
    if (this.platformMuted || !this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = gainScale * this.settings.sfxVolume;
    if (vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick(): void {
    this.tone(620, 880, 0.07, 'triangle', 0.12);
  }

  playJump(): void {
    this.tone(290, 580, 0.14, 'sine', 0.14);
  }

  playWindJump(): void {
    this.tone(420, 960, 0.22, 'triangle', 0.16);
  }

  playGustBlast(): void {
    this.tone(360, 140, 0.24, 'sawtooth', 0.11);
  }

  playWindPull(): void {
    this.tone(240, 520, 0.16, 'sine', 0.09);
  }

  playBounce(): void {
    this.tone(200, 680, 0.2, 'sine', 0.18);
  }

  playPinwheel(): void {
    this.tone(523, 1046, 0.28, 'triangle', 0.15);
  }

  playStunt(): void {
    this.tone(587, 1175, 0.18, 'triangle', 0.14);
  }

  playToken(): void {
    this.tone(880, 1320, 0.11, 'sine', 0.12);
  }

  playStar(): void {
    this.tone(660, 1320, 0.2, 'triangle', 0.16);
  }

  playRing(): void {
    this.tone(740, 1480, 0.19, 'sine', 0.15);
  }

  playUnlock(): void {
    this.tone(523, 1046, 0.32, 'triangle', 0.18);
  }

  playBuild(): void {
    this.tone(440, 880, 0.14, 'triangle', 0.15);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => this.tone(660, 1320, 0.18, 'sine', 0.14), 75);
    }
  }

  playDismantle(): void {
    this.tone(520, 240, 0.16, 'triangle', 0.13);
  }

  playClimb(): void {
    this.tone(320, 480, 0.1, 'triangle', 0.12);
  }

  playComplete(): void {
    this.tone(523, 784, 0.18, 'triangle', 0.16);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => this.tone(659, 1046, 0.24, 'triangle', 0.17), 140);
      window.setTimeout(() => this.tone(784, 1568, 0.35, 'triangle', 0.18), 300);
    }
  }
}

export const audioManager = new AudioManagerImpl();
