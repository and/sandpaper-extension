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
const pad = (n) => String(n).padStart(2, '0');
const siteName = (site) => (SITES[site] || { name: site }).name;

function mediaBlock(t, slot, caption) {
  const m = t.media[slot];
  const label = slot === 'before' ? 'Rough' : 'Smooth';
  let inner;
  if (!m) inner = `<div class="empty mono">No capture yet</div>`;
  else if (m.kind === 'video') inner = `<video src="${esc(m.out)}" controls muted loop playsinline></video>`;
  else inner = `<img src="${esc(m.out)}" alt="${slot === 'before' ? 'Before' : 'After'}: ${esc(t.title)}" loading="lazy">`;
  return `<figure class="${slot}"><div class="tag mono">${label}</div><div class="shot">${inner}</div><figcaption>${esc(caption)}</figcaption></figure>`;
}

function checked(t) {
  const c = t.last_checked;
  if (!c) return '';
  const when = new Date(c.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `<span class="checked">Checked <time datetime="${esc(c.date)}">${esc(when)}</time><br>${esc(HOW[c.how])}</span>`;
}

function card(t, number) {
  const s = STATUS[t.status] || STATUS.unverified;
  const people = (t.contributors || [])
    .map((u) => `<a class="person" href="https://github.com/${esc(u)}"><img src="https://github.com/${esc(u)}.png?size=48" alt="" width="24" height="24" loading="lazy">${esc(u)}</a>`)
    .join('');
  const demo = t.demo_url ? ` · <a href="${esc(t.demo_url)}">Demo page</a>${t.needs_login ? ' (needs a sign-in with access)' : ''}` : '';
  const steps = Array.isArray(t.how_to_check) && t.how_to_check.length
    ? `<details class="check"><summary class="mono">How to check it yourself</summary><ol>${t.how_to_check.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></details>`
    : '';
  return `<article class="tweak rise" style="--i:${number + 3}" id="${esc(t.site)}-${esc(t.id)}">
  <header class="tweak-head">
    <span class="no mono">No. ${pad(number)}</span>
    <h3>${esc(t.title)}</h3>
    <span class="stamp"><span class="status ${esc(t.status)}" title="${esc(s.note)}">${esc(s.label)}</span>${checked(t)}</span>
    ${t.page ? `<p class="where">${esc(t.page)}${demo}</p>` : ''}
  </header>
  <div class="pair">
    ${mediaBlock(t, 'before', t.problem)}
    ${mediaBlock(t, 'after', t.fix)}
  </div>
  ${steps}
  <div class="meta">
    <span class="by">By ${people}</span>
    ${t.stores ? `<span>Remembers on your device: ${esc(t.stores)}</span>` : ''}
    <span class="right mono"><a href="${REPO}/tree/main/${esc(t.where)}">Source</a></span>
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
      <span><strong>${esc(user)}</strong><small>${list.length} ${list.length === 1 ? 'tweak' : 'tweaks'} · ${esc([...new Set(list.map((t) => siteName(t.site)))].join(', '))}</small></span>
    </a>`).join('\n    ');
  return `<section class="site" id="contributors">
    <div class="site-head"><h2>Contributors</h2><span class="count mono">${sorted.length} ${sorted.length === 1 ? 'person' : 'people'}</span></div>
    <div class="people">
    ${cards}
    </div>
    <p class="note">Everyone credited on a tweak. <a href="${REPO}/graphs/contributors">All code contributors on GitHub</a>.</p>
  </section>`;
}

// The grit strip under the title: teeth on the left that wear down to a flat edge.
function strip() {
  const W = 1200, H = 74, base = 30, points = [`0,${H}`];
  let x = 0, up = true;
  while (x < W * 0.62) {
    const wear = 1 - x / (W * 0.62);
    const amp = 26 * wear * wear;
    points.push(`${x.toFixed(1)},${(base + (up ? -amp : amp * 0.35)).toFixed(1)}`);
    x += 9 + 13 * wear;
    up = !up;
  }
  points.push(`${(W * 0.62).toFixed(1)},${base}`, `${W},${base}`, `${W},${H}`);
  return `<svg class="strip" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M${points.join(' L')} Z"/></svg>`;
}

function page(tweaks) {
  const bySite = {};
  for (const t of tweaks) (bySite[t.site] = bySite[t.site] || []).push(t);
  const sites = Object.keys(bySite).sort();
  const people = new Set(tweaks.flatMap((t) => t.contributors || []));
  let number = 0;
  const sections = sites.map((site, i) => {
    const n = bySite[site].length;
    return `<section class="site" id="${esc(site)}">
  <div class="site-head"><span class="n mono">${pad(i + 1)}</span><h2>${esc(siteName(site))}</h2><span class="count mono">${n} ${n === 1 ? 'tweak' : 'tweaks'}</span></div>
  ${bySite[site].map((t) => card(t, ++number)).join('\n')}
</section>`;
  }).join('\n');
  const plural = (n, word) => `<b>${n}</b> ${word}${n === 1 ? '' : 's'}`;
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
<link rel="preload" href="fonts/bricolage-grotesque.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="fonts/fonts.css">
<link rel="stylesheet" href="style.css">
</head>
<body>
<a class="skip" href="#tweaks">Skip to the tweaks</a>
<div class="wrap">
  <header class="hero">
    <div class="kicker mono rise"><img src="icon.svg" alt=""><span>A Chrome extension, made by its users</span><span class="v">v${esc(VERSION)}</span></div>
    <h1 class="rise" style="--i:1">Sand<span>paper</span></h1>
    <p class="lede rise" style="--i:2">Small, community-made fixes for the rough spots on websites you use every day. Each one shows the rough spot, the fix, who made it and when it was last checked.</p>
    <div class="actions rise" style="--i:3">
      <a class="btn primary" href="${REPO}/releases/latest">Install the extension</a>
      <a class="btn" href="#report">Report a rough spot</a>
      <a class="btn" href="#contribute">Contribute a tweak</a>
      <a class="btn" href="#contributors">Meet the contributors</a>
    </div>
    ${strip()}
    <div class="tally mono"><span>${plural(tweaks.length, 'tweak')}</span><span>${plural(sites.length, 'site')}</span><span>${plural(people.size, 'contributor')}</span><span>Every tweak can be <b>switched off</b></span><span>Collects <b>nothing</b></span></div>
  </header>
  <main id="tweaks">
  ${sections || '<section class="site"><p>No tweaks yet.</p></section>'}
  </main>
  ${contributorsSection(tweaks)}
  <section class="site">
    <div class="site-head"><h2>Get involved</h2></div>
    <div class="cols">
      <div class="panel dark" id="report">
        <span class="mono">No code needed</span>
        <h3>Found a rough spot?</h3>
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
      <div class="panel brick" id="contribute">
        <span class="mono">For developers</span>
        <h3>Contribute a tweak</h3>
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
  </section>
  <footer class="end mono">
    <span>Sandpaper collects nothing. Tweaks run only in your browser.</span>
    <span><a href="${REPO}">Source</a> · <a href="${REPO}/releases">Releases</a> · MIT</span>
  </footer>
</div>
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
