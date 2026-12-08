#!/usr/bin/env node
// Builds the Sandpaper gallery into site/dist from every tweaks/<site>/<tweak>/tweak.json.
// No dependencies: run with `node site/build.js`.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TWEAKS = path.join(ROOT, 'tweaks');
const DIST = path.join(__dirname, 'dist');
const REPO = 'https://github.com/and/sandpaper-extension';
const SITE_URL = 'https://and.github.io/sandpaper-extension/';
const TAGLINE = 'A community collection of small fixes for rough spots on popular websites, shipped as one Chrome extension.';
const SITES = JSON.parse(fs.readFileSync(path.join(__dirname, 'sites.json'), 'utf8'));

const STATUS = {
  working: { label: 'Working', note: 'Passed the latest check against the live site.' },
  broken: { label: 'Broken', note: 'The site changed and this tweak needs an update.' },
  'built-in': { label: 'Fixed by the site', note: 'The site now does this itself, so the tweak is retired.' },
  unverified: { label: 'Not yet checked', note: 'No automated check has run against the live site yet.' },
};
const HOW = { manual: 'by hand', automated: 'by the automated check' };
const MEDIA_TYPES = { '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.gif': 'image', '.webp': 'image', '.mp4': 'video', '.webm': 'video' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const errors = [];

function loadTweaks() {
  const out = [];
  for (const site of fs.readdirSync(TWEAKS).sort()) {
    const siteDir = path.join(TWEAKS, site);
    if (!fs.statSync(siteDir).isDirectory()) continue;
    for (const id of fs.readdirSync(siteDir).sort()) {
      const dir = path.join(siteDir, id);
      if (!fs.statSync(dir).isDirectory()) continue;
      const where = `tweaks/${site}/${id}`;
      const file = path.join(dir, 'tweak.json');
      if (!fs.existsSync(file)) { errors.push(`${where}: missing tweak.json`); continue; }
      let t;
      try { t = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { errors.push(`${where}/tweak.json: ${e.message}`); continue; }
      for (const key of ['title', 'problem', 'fix']) {
        if (typeof t[key] !== 'string' || !t[key].trim()) errors.push(`${where}/tweak.json: "${key}" is required`);
      }
      if (!Array.isArray(t.contributors) || !t.contributors.length || !t.contributors.every((c) => /^[A-Za-z0-9-]{1,39}$/.test(c))) {
        errors.push(`${where}/tweak.json: "contributors" must list at least one GitHub username`);
      }
      if (!STATUS[t.status]) errors.push(`${where}/tweak.json: "status" must be one of ${Object.keys(STATUS).join(', ')}`);
      if (!SITES[site]) errors.push(`${where}: add "${site}" to site/sites.json`);
      if (t.demo_url != null && !/^https:\/\/\S+$/.test(t.demo_url)) errors.push(`${where}/tweak.json: "demo_url" must be an https address or null`);
      if (t.stores != null && (typeof t.stores !== 'string' || !t.stores.trim())) errors.push(`${where}/tweak.json: "stores" must say in words what the tweak remembers`);
      if (t.how_to_check != null && (!Array.isArray(t.how_to_check) || !t.how_to_check.every((x) => typeof x === 'string'))) errors.push(`${where}/tweak.json: "how_to_check" must be a list of steps`);
      if (t.needs_login != null && typeof t.needs_login !== 'boolean') errors.push(`${where}/tweak.json: "needs_login" must be true or false`);
      if (t.last_checked != null) {
        const c = t.last_checked;
        if (!c || !/^\d{4}-\d{2}-\d{2}$/.test(c.date || '') || isNaN(Date.parse(c.date))) errors.push(`${where}/tweak.json: "last_checked.date" must be a date like 2026-12-08`);
        if (!c || !HOW[c.how]) errors.push(`${where}/tweak.json: "last_checked.how" must be one of ${Object.keys(HOW).join(', ')}`);
      } else if (t.status !== 'unverified') {
        errors.push(`${where}/tweak.json: "last_checked" is required unless status is unverified`);
      }
      const media = {};
      for (const slot of ['before', 'after']) {
        const rel = t.media && t.media[slot];
        if (!rel) continue;
        const src = path.resolve(dir, rel);
        const kind = MEDIA_TYPES[path.extname(rel).toLowerCase()];
        if (!src.startsWith(dir + path.sep)) errors.push(`${where}: media.${slot} must stay inside the tweak folder`);
        else if (!kind) errors.push(`${where}: media.${slot} must be one of ${Object.keys(MEDIA_TYPES).join(' ')}`);
        else if (!fs.existsSync(src)) errors.push(`${where}: media.${slot} file not found (${rel})`);
        else media[slot] = { src, kind, out: `media/${site}/${id}/${slot}${path.extname(rel).toLowerCase()}` };
      }
      out.push({ ...t, site, id, where, media });
    }
  }
  return out;
}

const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8')).version;
const siteName = (site) => (SITES[site] || { name: site }).name;
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Width and height of a PNG, GIF or JPEG, read from the file's first bytes. Null for anything else.
function imageSize(file) {
  try {
    const b = fs.readFileSync(file);
    if (b.toString('latin1', 1, 4) === 'PNG') return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    if (b.toString('latin1', 0, 3) === 'GIF') return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
    if (b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xff) return null;
        const marker = b[i + 1];
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
        i += 2 + b.readUInt16BE(i + 2);
      }
    }
  } catch (e) { /* fall through */ }
  return null;
}

function mediaBlock(t, slot) {
  const m = t.media[slot];
  const label = slot === 'before' ? 'Before' : 'After';
  let inner;
  if (!m) inner = `<div class="empty label">No capture yet</div>`;
  else if (m.kind === 'video') inner = `<video src="${esc(m.out)}" controls muted loop playsinline></video>`;
  else {
    const size = imageSize(m.src);
    inner = `<img src="${esc(m.out)}" alt="${label}: ${esc(t.title)}"${size ? ` width="${size.w}" height="${size.h}"` : ''} loading="lazy">`;
  }
  return `<figure class="${slot}"><figcaption class="label">${label}</figcaption>${inner}</figure>`;
}

function checked(t) {
  const c = t.last_checked;
  if (!c) return '';
  const when = new Date(c.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return ` · checked <time datetime="${esc(c.date)}">${esc(when)}</time> ${esc(HOW[c.how])}`;
}

function card(t) {
  const s = STATUS[t.status] || STATUS.unverified;
  const people = (t.contributors || [])
    .map((u) => `<a href="https://github.com/${esc(u)}"><img src="https://github.com/${esc(u)}.png?size=36" alt="" width="18" height="18" loading="lazy">by @${esc(u)}</a>`)
    .join('');
  const demo = t.demo_url ? ` <a href="${esc(t.demo_url)}">Open the demo page</a>${t.needs_login ? ' (needs a sign-in with access)' : ''}.` : '';
  const steps = Array.isArray(t.how_to_check) && t.how_to_check.length
    ? `<details class="check"><summary>How to check it yourself</summary><ol>${t.how_to_check.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></details>`
    : '';
  // Tall captures sit side by side; wide strips stack.
  const sizes = ['before', 'after'].map((slot) => t.media[slot] && t.media[slot].kind === 'image' && imageSize(t.media[slot].src)).filter(Boolean);
  const side = sizes.length > 0 && sizes.every((x) => x.w / x.h < 2.6);
  return `<article class="tweak" id="${esc(t.site)}-${esc(t.id)}">
  <div class="words">
    <p class="id label">${esc(t.site)}/${esc(t.id)}</p>
    <h3>${esc(t.title)}</h3>
    <p><strong>Rough:</strong> ${esc(t.problem)}</p>
    <p><strong>Smooth:</strong> ${esc(t.fix)}</p>
    ${t.page ? `<p class="where">Where: ${esc(t.page)}.${demo}</p>` : ''}
    ${t.stores ? `<p class="stores">Remembers on your device: ${esc(t.stores)}</p>` : ''}
    ${steps}
    <div class="chips">
      <span class="status ${esc(t.status)}" title="${esc(s.note)}">${esc(s.label)}${checked(t)}</span>
      ${people}
      <a href="${REPO}/tree/main/${esc(t.where)}">Source</a>
    </div>
  </div>
  <div class="shots${side ? ' side' : ''}">
    ${mediaBlock(t, 'before')}
    ${mediaBlock(t, 'after')}
  </div>
</article>`;
}

function contributorsSection(tweaks) {
  const people = new Map();
  for (const t of tweaks) {
    for (const user of t.contributors || []) {
      if (!people.has(user)) people.set(user, []);
      people.get(user).push(t);
    }
  }
  const sorted = [...people.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const cards = sorted.map(([user, list]) => `<a class="contributor" href="https://github.com/${esc(user)}">
      <img src="https://github.com/${esc(user)}.png?size=104" alt="" width="52" height="52" loading="lazy">
      <span><strong>${esc(user)}</strong><small>${count(list.length, 'tweak')} · ${esc([...new Set(list.map((t) => siteName(t.site)))].join(', '))}</small></span>
    </a>`).join('\n    ');
  return `<section class="site wrap people-wrap" id="contributors">
    <div class="site-head"><h2>Contributors</h2><span class="count label">${count(sorted.length, 'person').replace('persons', 'people')}</span></div>
    <div class="people">
    ${cards}
    </div>
    <p class="note">Everyone credited on a tweak. <a href="${REPO}/graphs/contributors">All code contributors on GitHub</a>.</p>
  </section>`;
}

function page(tweaks) {
  const bySite = {};
  for (const t of tweaks) (bySite[t.site] = bySite[t.site] || []).push(t);
  const sites = Object.keys(bySite).sort();
  const sections = sites.map((site) => `<section class="site" id="${esc(site)}">
  <div class="site-head"><h2>${esc(siteName(site))}</h2><span class="count label">${count(bySite[site].length, 'tweak')}</span></div>
  ${bySite[site].map((t) => card(t)).join('\n')}
</section>`).join('\n');
  const covered = sites.map((site) => `<a href="#${esc(site)}"><strong>${esc(siteName(site))}</strong><span>${count(bySite[site].length, 'tweak')}</span></a>`).join('\n      ');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sandpaper: small fixes for rough spots on the web</title>
<meta name="description" content="${esc(TAGLINE)}">
<meta property="og:type" content="website">
<meta property="og:title" content="Sandpaper: small fixes for rough spots on the web">
<meta property="og:description" content="${esc(TAGLINE)}">
<meta property="og:url" content="${SITE_URL}">
<meta property="og:image" content="${SITE_URL}social.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="icon" href="icon32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="icon128.png">
<link rel="preload" href="fonts/space-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="fonts/fonts.css">
<link rel="stylesheet" href="style.css">
</head>
<body>
<a class="skip" href="#tweaks">Skip to the tweaks</a>
<header class="top">
  <div class="wrap bar">
    <a class="brand" href="#top"><img src="icon.svg" alt="">Sandpaper</a>
    <nav>
      <a href="#tweaks">Tweaks</a>
      <a href="#contributors">Contributors</a>
      <a href="#involved">Get involved</a>
      <a href="${REPO}">GitHub</a>
      <a class="btn dark" href="${REPO}/releases/latest">Get the extension</a>
    </nav>
  </div>
</header>
<section class="hero wrap" id="top">
  <div class="pitch">
    <p class="eyebrow label">A community Chrome extension · v${esc(VERSION)}</p>
    <h1>Small fixes for the rough spots on everyday websites.</h1>
    <p class="lede">Each tweak smooths one annoyance on one site. Nothing is collected, nothing is sent anywhere, and you can switch any tweak off.</p>
    <div class="actions">
      <a class="btn primary" href="${REPO}/releases/latest">Get the extension</a>
      <a class="btn" href="#report">Report a rough spot</a>
    </div>
  </div>
  <aside class="covered">
    <p class="label">Sites covered so far</p>
      ${covered || '<p>None yet.</p>'}
    <p>Your site missing? Tell us what annoys you and someone may smooth it.</p>
  </aside>
</section>
<main id="tweaks" class="wrap">
${sections || '<section class="site"><p>No tweaks yet.</p></section>'}
</main>
${contributorsSection(tweaks)}
<section class="involved" id="involved">
  <div class="wrap">
    <h2>Found a rough spot? Two ways to get it smoothed.</h2>
    <div class="cols">
      <div class="panel" id="report">
        <span class="label">No code needed</span>
        <h3>Report it</h3>
        <p>If something on a website confuses you or slows you down, tell us. A developer can build the fix.</p>
        <ol>
          <li>Open a "Rough spot" issue.</li>
          <li>Give the page address. If it needs a sign-in, describe how to get there.</li>
          <li>Say what is confusing and what you would expect.</li>
          <li>Attach a screenshot or short recording, with anything private cropped out.</li>
        </ol>
        <a class="btn" href="${REPO}/issues/new?template=rough-spot.yml">Report a rough spot</a>
        <p class="small">A tweak stopped working? <a href="${REPO}/issues/new?template=broken-tweak.yml">Report a broken tweak</a>.</p>
      </div>
      <div class="panel" id="contribute">
        <span class="label">For developers</span>
        <h3>Build the tweak</h3>
        <p>A tweak is a small script that fixes one rough spot on one site. A contribution includes:</p>
        <ol>
          <li>The script, in its own folder.</li>
          <li>A public demo page where the rough spot can be seen, and the steps to check it, so the daily automated check can test it.</li>
          <li>A before image and an after image or GIF, captured from the demo page.</li>
          <li>A short description and your GitHub username, for this gallery.</li>
        </ol>
        <a class="btn" href="${REPO}/blob/main/CONTRIBUTING.md">Read the contributing guide</a>
        <p class="small">Every tweak is reviewed before it ships: no network requests, no data collection, no remote code.</p>
      </div>
    </div>
    <footer class="end">
      <span>Sandpaper collects nothing. Tweaks run only in your browser.</span>
      <span><a href="${REPO}">Source</a> · <a href="${REPO}/releases">Releases</a> · MIT licence</span>
    </footer>
  </div>
</section>
</body>
</html>
`;
}

const tweaks = loadTweaks();
if (errors.length) {
  console.error('Gallery build failed:\n' + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
for (const f of ['icon.svg', 'icon32.png', 'icon128.png']) {
  fs.copyFileSync(path.join(ROOT, 'icons', f), path.join(DIST, f));
}
fs.copyFileSync(path.join(__dirname, 'social.png'), path.join(DIST, 'social.png'));
fs.copyFileSync(path.join(__dirname, 'style.css'), path.join(DIST, 'style.css'));
fs.mkdirSync(path.join(DIST, 'fonts'), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'assets', 'fonts'))) {
  if (/\.(woff2|css|txt)$/.test(f)) fs.copyFileSync(path.join(ROOT, 'assets', 'fonts', f), path.join(DIST, 'fonts', f));
}
for (const t of tweaks) {
  for (const m of Object.values(t.media)) {
    fs.mkdirSync(path.dirname(path.join(DIST, m.out)), { recursive: true });
    fs.copyFileSync(m.src, path.join(DIST, m.out));
  }
}
fs.writeFileSync(path.join(DIST, 'index.html'), page(tweaks));
console.log(`Built site/dist with ${tweaks.length} ${tweaks.length === 1 ? 'tweak' : 'tweaks'}.`);
