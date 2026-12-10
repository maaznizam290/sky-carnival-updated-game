export interface CrazyGamesGameSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

interface CrazyGamesGameModule {
  loadingStart?: () => void;
  loadingStop?: () => void;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  happytime?: () => Promise<void> | void;
  settings?: CrazyGamesGameSettings;
  addSettingsChangeListener?: (cb: (settings: CrazyGamesGameSettings) => void) => void;
  removeSettingsChangeListener?: (cb: (settings: CrazyGamesGameSettings) => void) => void;
}

interface CrazyGamesSDKv3 {
  init: () => Promise<void>;
  environment?: string;
  game?: CrazyGamesGameModule;
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDKv3;
    };
  }
}

export class CrazyGamesBridge {
  private initialized = false;
  private initPromise: Promise<boolean> | null = null;
  private gameplayActive = false;
  private loadingStopped = false;
  private platformMuted = false;
  private muteListeners = new Set<(muted: boolean) => void>();

  private getSdk(): CrazyGamesSDKv3 | undefined {
    if (typeof window === 'undefined') return undefined;
    return window.CrazyGames?.SDK;
  }

  private getSafeGameModule(): CrazyGamesGameModule | undefined {
    if (!this.initialized) return undefined;
    try {
      const sdk = this.getSdk();
      if (!sdk || sdk.environment === 'disabled') {
        return undefined;
      }
      return sdk.game;
    } catch {
      return undefined;
    }
  }

  async init(): Promise<boolean> {
    if (this.initialized) return true;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const sdk = this.getSdk();
      if (!sdk || typeof sdk.init !== 'function') {
        return false;
      }

      try {
        await sdk.init();
        if (sdk.environment === 'disabled') {
          this.initialized = false;
          return false;
        }

        // Accessing sdk.game on unsupported domains throws sdkDisabled; verify inside try/catch first
        const game = sdk.game;
        if (!game) {
          this.initialized = false;
          return false;
        }

        this.initialized = true;

        try {
          game.loadingStart?.();
        } catch {
          // Ignore outside CrazyGames host
        }

        const applyPlatformSettings = (settings?: CrazyGamesGameSettings) => {
          const muted = Boolean(settings?.muteAudio);
          if (muted !== this.platformMuted) {
            this.platformMuted = muted;
            for (const listener of this.muteListeners) {
              listener(muted);
            }
          }
        };

        applyPlatformSettings(game.settings);
        game.addSettingsChangeListener?.(applyPlatformSettings);

        return true;
      } catch {
        this.initialized = false;
        return false;
      }
    })();

    return this.initPromise;
  }

  markLoadingComplete(): void {
    if (this.loadingStopped) return;
    this.loadingStopped = true;
    try {
      this.getSafeGameModule()?.loadingStop?.();
    } catch {
      // Ignore outside CrazyGames host
    }
  }

  gameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    try {
      this.getSafeGameModule()?.gameplayStart?.();
    } catch {
      // Ignore outside CrazyGames host
    }
  }

  gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    try {
      this.getSafeGameModule()?.gameplayStop?.();
    } catch {
      // Ignore outside CrazyGames host
    }
  }

  happytime(): void {
    try {
      void this.getSafeGameModule()?.happytime?.();
    } catch {
      // Ignore outside CrazyGames host
    }
  }

  isPlatformMuted(): boolean {
    return this.platformMuted;
  }

  onPlatformMuteChange(listener: (muted: boolean) => void): () => void {
    this.muteListeners.add(listener);
    listener(this.platformMuted);
    return () => {
      this.muteListeners.delete(listener);
    };
  }
}

export const crazyGamesSdk = new CrazyGamesBridge();
