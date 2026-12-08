// The Sandpaper menu: version, the tweaks in this build, links, and a check for a newer release.
(() => {
  const RELEASES_API = 'https://api.github.com/repos/and/sandpaper-extension/releases/latest';
  const RELEASES_PAGE = 'https://github.com/and/sandpaper-extension/releases';
  const CACHE_KEY = 'sandpaper:latest-release';
  const CACHE_FOR = 6 * 60 * 60 * 1000;
  const SITE_NAMES = { github: 'GitHub', irctc: 'IRCTC' };

  const manifest = chrome.runtime.getManifest();
  const $ = (id) => document.getElementById(id);

  $('version').textContent = `Version ${manifest.version}`;
  $('notes-link').href = `${RELEASES_PAGE}/tag/v${manifest.version}`;
  $('notes-link').textContent = `What's new in ${manifest.version}`;
  $('tweaks-notes').href = `${RELEASES_PAGE}/tag/v${manifest.version}`;
  $('tweaks-notes').textContent = `Release notes for ${manifest.version}`;

  // ---- the tweak list can be closed; it comes back by itself with the next version
  const HIDE_KEY = 'sandpaper:tweak-list-hidden-in';
  function showTweakList(show) {
    $('tweaks-box').hidden = !show;
    $('tweaks-open').hidden = show;
    try {
      if (show) localStorage.removeItem(HIDE_KEY);
      else localStorage.setItem(HIDE_KEY, manifest.version);
    } catch (e) { /* not fatal: the choice just is not remembered */ }
  }
  let hiddenIn = null;
  try { hiddenIn = localStorage.getItem(HIDE_KEY); } catch (e) { /* ignore */ }
  if (hiddenIn === manifest.version) { $('tweaks-box').hidden = true; $('tweaks-open').hidden = false; }
  $('tweaks-close').addEventListener('click', () => showTweakList(false));
  $('tweaks-open').addEventListener('click', (event) => { event.preventDefault(); showTweakList(true); });

  // ---- tweaks in this build, read from the manifest and each tweak's tweak.json
  async function listTweaks() {
    const folders = new Set();
    for (const block of manifest.content_scripts || []) {
      for (const file of block.js || []) {
        const match = /^(tweaks\/[^/]+\/[^/]+)\//.exec(file);
        if (match) folders.add(match[1]);
      }
    }
    const list = $('tweaks');
    list.textContent = '';
    for (const folder of [...folders].sort()) {
      const [, site, id] = folder.split('/');
      let title = id;
      try {
        const info = await (await fetch(chrome.runtime.getURL(`${folder}/tweak.json`))).json();
        if (info && typeof info.title === 'string') title = info.title;
      } catch (e) {
        // No description packaged for this tweak: fall back to its folder name.
      }
      const item = document.createElement('li');
      const name = document.createElement('span');
      name.className = 'site';
      name.textContent = `${SITE_NAMES[site] || site}: `;
      item.append(name, title);
      list.append(item);
    }
    if (!folders.size) list.textContent = 'No tweaks in this build.';
  }

  // ---- update check
  const parts = (v) => String(v).replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  function isNewer(latest, current) {
    const a = parts(latest), b = parts(current);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
    }
    return false;
  }

  function readCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
      return cached && typeof cached.at === 'number' ? cached : null;
    } catch (e) {
      return null;
    }
  }

  async function latestRelease() {
    const cached = readCache();
    if (cached && Date.now() - cached.at < CACHE_FOR) return cached;
    try {
      const response = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
      if (!response.ok) return cached;
      const data = await response.json();
      const fresh = {
        at: Date.now(),
        tag: String(data.tag_name || ''),
        notes: String(data.body || '').slice(0, 6000),
        url: String(data.html_url || ''),
      };
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(fresh)); } catch (e) { /* not fatal */ }
      return fresh;
    } catch (e) {
      return cached; // offline or blocked: say nothing
    }
  }

  async function showUpdate() {
    const release = await latestRelease();
    if (!release || !release.tag) return;
    $('checked').textContent = `Last checked ${new Date(release.at).toLocaleString()}.`;
    if (!isNewer(release.tag, manifest.version)) return;
    $('update-title').textContent = `Version ${release.tag.replace(/^v/, '')} is available`;
    // Release notes arrive as Markdown; show them as tidy plain text.
    const summary = release.notes
      .split(/^## (All \d+ tweaks?|Install)\b/m)[0] // keep what is new; drop the full list and install steps
      .split('\n')
      .filter((line) => !/^\s*\|/.test(line)) // tables hold the pictures
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\n{3,}/g, '\n\n');
    const notes = summary.replace(/^#+\s*/gm, '').replace(/^[*-]\s+/gm, '\u2022 ').replace(/\*\*/g, '').trim();
    $('update-notes').textContent = notes || 'No release notes were written for this version.';
    // Only ever link to the project's own release pages.
    $('update-link').href = release.url.startsWith(`${RELEASES_PAGE}/`) ? release.url : RELEASES_PAGE;
    $('update').hidden = false;
  }

  listTweaks();
  showUpdate();
})();
