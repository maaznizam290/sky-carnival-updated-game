/**
 * Sky Islands: Cloud Carnival — CrazyGames HTML5 SDK v3 Helper
 * Requires <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script> in index.html.
 */
(function (globalScope) {
  let initialized = false;
  let gameplayActive = false;

  function getSdk() {
    return globalScope.CrazyGames && globalScope.CrazyGames.SDK
      ? globalScope.CrazyGames.SDK
      : null;
  }

  function getSafeGameModule() {
    if (!initialized) return null;
    try {
      const sdk = getSdk();
      if (!sdk || sdk.environment === 'disabled') return null;
      return sdk.game || null;
    } catch (_err) {
      return null;
    }
  }

  async function init(onMuteChange) {
    const sdk = getSdk();
    if (!sdk || typeof sdk.init !== 'function') return false;
    try {
      await sdk.init();
      if (sdk.environment === 'disabled') {
        initialized = false;
        return false;
      }
      const game = sdk.game;
      if (!game) {
        initialized = false;
        return false;
      }
      initialized = true;
      if (typeof game.loadingStart === 'function') {
        game.loadingStart();
      }
      if (typeof onMuteChange === 'function') {
        if (game.settings) {
          onMuteChange(Boolean(game.settings.muteAudio));
        }
        if (typeof game.addSettingsChangeListener === 'function') {
          game.addSettingsChangeListener(function (settings) {
            onMuteChange(Boolean(settings && settings.muteAudio));
          });
        }
      }
      return true;
    } catch (_err) {
      initialized = false;
      return false;
    }
  }

  function loadingStop() {
    try {
      const game = getSafeGameModule();
      if (game && typeof game.loadingStop === 'function') {
        game.loadingStop();
      }
    } catch (_err) {
      // Ignore outside CrazyGames host
    }
  }

  function gameplayStart() {
    if (gameplayActive) return;
    gameplayActive = true;
    try {
      const game = getSafeGameModule();
      if (game && typeof game.gameplayStart === 'function') {
        game.gameplayStart();
      }
    } catch (_err) {
      // Ignore outside CrazyGames host
    }
  }

  function gameplayStop() {
    if (!gameplayActive) return;
    gameplayActive = false;
    try {
      const game = getSafeGameModule();
      if (game && typeof game.gameplayStop === 'function') {
        game.gameplayStop();
      }
    } catch (_err) {
      // Ignore outside CrazyGames host
    }
  }

  function happytime() {
    try {
      const game = getSafeGameModule();
      if (game && typeof game.happytime === 'function') {
        game.happytime();
      }
    } catch (_err) {
      // Ignore outside CrazyGames host
    }
  }

  globalScope.SkyIslandsCrazyGamesSDK = {
    init: init,
    loadingStop: loadingStop,
    gameplayStart: gameplayStart,
    gameplayStop: gameplayStop,
    happytime: happytime,
  };
})(typeof window !== 'undefined' ? window : globalThis);
