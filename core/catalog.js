// Shared by the menu and the settings page: which tweaks this build contains,
// and which of them the user has switched off.
const Sandpaper = (() => {
  const KEY = 'disabledTweaks';
  const manifest = chrome.runtime.getManifest();

  async function json(file, fallback) {
    try {
      return await (await fetch(chrome.runtime.getURL(file))).json();
    } catch (error) {
      return fallback;
    }
  }

  // [{ id: 'github/conflict-hover', site, siteName, title, fix, problem, page, stores }]
  async function tweaks() {
    const sites = await json('site/sites.json', {});
    const folders = new Set();
    for (const block of manifest.content_scripts || []) {
      for (const file of block.js || []) {
        const match = /^tweaks\/([^/]+\/[^/]+)\//.exec(file);
        if (match) folders.add(match[1]);
      }
    }
    const list = [];
    for (const id of [...folders].sort()) {
      const [site, name] = id.split('/');
      const info = await json(`tweaks/${id}/tweak.json`, {});
      list.push({
        id,
        site,
        siteName: (sites[site] && sites[site].name) || site,
        title: typeof info.title === 'string' ? info.title : name,
        fix: typeof info.fix === 'string' ? info.fix : '',
        problem: typeof info.problem === 'string' ? info.problem : '',
        page: typeof info.page === 'string' ? info.page : '',
        stores: typeof info.stores === 'string' ? info.stores : '',
      });
    }
    return list;
  }

  function disabled() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get({ [KEY]: [] }, (data) => resolve(new Set(chrome.runtime.lastError ? [] : data[KEY] || [])));
      } catch (error) {
        resolve(new Set());
      }
    });
  }

  function setDisabled(set) {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.set({ [KEY]: [...set].sort() }, () => resolve(!chrome.runtime.lastError));
      } catch (error) {
        resolve(false);
      }
    });
  }

  return { manifest, tweaks, disabled, setDisabled };
})();
