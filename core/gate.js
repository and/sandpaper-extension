// Loaded before every tweak. A tweak starts only if the user has not switched it off
// on the settings page. If the setting cannot be read, the tweak runs: on is the default.
(() => {
  const KEY = 'disabledTweaks';
  globalThis.sandpaper = {
    run(id, start) {
      const go = () => {
        try {
          start();
        } catch (error) {
          console.error(`[Sandpaper] ${id} stopped with an error`, error);
        }
      };
      try {
        chrome.storage.local.get({ [KEY]: [] }, (data) => {
          if (chrome.runtime.lastError) return go();
          if (!(data[KEY] || []).includes(id)) go();
        });
      } catch (error) {
        go();
      }
    },
  };
})();
