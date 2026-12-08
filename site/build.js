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

function mediaBlock(t, slot, caption) {
  const m = t.media[slot];
  const label = slot === 'before' ? 'The rough spot' : 'With Sandpaper';
  let inner;
  if (!m) inner = `<div class="empty">No capture yet</div>`;
  else if (m.kind === 'video') inner = `<video src="${esc(m.out)}" controls muted loop playsinline></video>`;
  else inner = `<img src="${esc(m.out)}" alt="${esc(label)}: ${esc(t.title)}" loading="lazy">`;
  return `<figure class="${slot}"><div class="tag">${label}</div>${inner}<figcaption>${esc(caption)}</figcaption></figure>`;
}

function checked(t) {
  const c = t.last_checked;
  if (!c) return '';
  const when = new Date(c.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `<span class="checked">Last checked <time datetime="${esc(c.date)}">${esc(when)}</time>, ${esc(HOW[c.how])}</span>`;
}

function card(t) {
  const s = STATUS[t.status] || STATUS.unverified;
  const people = (t.contributors || [])
    .map((u) => `<a class="person" href="https://github.com/${esc(u)}"><img src="https://github.com/${esc(u)}.png?size=48" alt="" width="24" height="24">${esc(u)}</a>`)
    .join('');
  return `<article class="card" id="${esc(t.site)}-${esc(t.id)}">
  <header>
    <h3>${esc(t.title)}</h3>
    <span class="state"><span class="status ${esc(t.status)}" title="${esc(s.note)}">${esc(s.label)}</span>${checked(t)}</span>
  </header>
  ${t.page ? `<p class="where">Where: ${esc(t.page)}${t.demo_url ? ` · <a href="${esc(t.demo_url)}">Demo page</a>${t.needs_login ? ' (needs a GitHub sign-in with access)' : ''}` : ''}</p>` : ''}
  <div class="pair">
    ${mediaBlock(t, 'before', t.problem)}
    ${mediaBlock(t, 'after', t.fix)}
  </div>
  ${t.stores ? `<p class="stores">Remembers on your device: ${esc(t.stores)}</p>` : ''}
  <footer>
    <span class="by">Contributed by ${people}</span>
    <a class="source" href="${REPO}/tree/main/${esc(t.where)}">View source</a>
  </footer>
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
      <img src="https://github.com/${esc(user)}.png?size=96" alt="" width="48" height="48" loading="lazy">
      <span><strong>${esc(user)}</strong><span class="small">${list.length} ${list.length === 1 ? 'tweak' : 'tweaks'}: ${esc(list.map((t) => (SITES[t.site] || { name: t.site }).name).filter((v, i, a) => a.indexOf(v) === i).join(', '))}</span></span>
    </a>`).join('\n    ');
  return `<section id="contributors">
    <h2>Contributors <span class="count">${sorted.length} ${sorted.length === 1 ? 'person' : 'people'}</span></h2>
    <p class="lede small-lede">Everyone who has contributed a tweak. <a href="${REPO}/graphs/contributors">See all code contributors on GitHub</a>.</p>
    <div class="people">
    ${cards}
    </div>
  </section>`;
}

function page(tweaks) {
  const bySite = {};
  for (const t of tweaks) (bySite[t.site] = bySite[t.site] || []).push(t);
  const sections = Object.keys(bySite).sort().map((site) => {
    const info = SITES[site] || { name: site };
    const n = bySite[site].length;
    return `<section>
  <h2>${esc(info.name)} <span class="count">${n} ${n === 1 ? 'tweak' : 'tweaks'}</span></h2>
  ${bySite[site].map(card).join('\n')}
</section>`;
  }).join('\n');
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
<style>
:root{--ink:#1c1b1a;--soft:#5f5b57;--line:#e4dfda;--bg:#faf8f6;--card:#fff;--brick:#c5542b;--brick-ink:#9c3f1e}
@media (prefers-color-scheme:dark){:root{--ink:#f1ece8;--soft:#aba39c;--line:#37322e;--bg:#181614;--card:#211e1b;--brick:#e0734a;--brick-ink:#f0906c}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:var(--brick-ink)}
.wrap{max-width:1080px;margin:0 auto;padding:0 24px}
.top{padding:56px 0 36px;border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:16px}
.brand img{width:56px;height:56px}
h1{margin:0;font-size:36px;line-height:1.15;letter-spacing:-.02em}
.lede{max-width:62ch;margin:16px 0 20px;color:var(--soft);font-size:18px}
.actions{display:flex;flex-wrap:wrap;gap:12px}
.btn{display:inline-block;padding:10px 16px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--ink);text-decoration:none;font-weight:600}
.btn.primary{background:var(--brick);border-color:var(--brick);color:#fff}
section{padding:40px 0 8px}
h2{margin:0 0 20px;font-size:24px}
.count{font-size:14px;font-weight:400;color:var(--soft);margin-left:8px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:24px;margin-bottom:24px}
.card header{display:flex;flex-wrap:wrap;align-items:center;gap:12px;justify-content:space-between}
h3{margin:0;font-size:20px}
.status{font-size:13px;font-weight:600;padding:4px 10px;border-radius:999px;border:1px solid var(--line);color:var(--soft);white-space:nowrap}
.status.working{color:#1a7f37;border-color:#1a7f37}
.status.broken{color:#cf222e;border-color:#cf222e}
.status.built-in{color:#0969da;border-color:#0969da}
.state{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.checked{font-size:13px;color:var(--soft)}
.where{margin:6px 0 0;color:var(--soft);font-size:14px}
.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px;margin:20px 0}
figure{margin:0;min-width:0}
.tag{font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;margin-bottom:8px;color:var(--soft)}
.after .tag{color:var(--brick-ink)}
figure img,figure video,.empty{display:block;width:100%;border:1px solid var(--line);border-radius:10px;background:var(--bg)}
.empty{aspect-ratio:16/9;display:grid;place-items:center;color:var(--soft);font-size:14px;border-style:dashed}
figcaption{margin-top:10px;font-size:15px}
.stores{margin:0 0 16px;font-size:14px;color:var(--soft)}
.card footer{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;padding-top:16px;border-top:1px solid var(--line);font-size:14px;color:var(--soft)}
.by{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.person{display:inline-flex;align-items:center;gap:6px;font-weight:600;text-decoration:none}
.person img{border-radius:50%}
.small-lede{font-size:15px;margin:-8px 0 20px}
.people{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}
.contributor{display:flex;align-items:center;gap:12px;padding:14px 16px;background:var(--card);border:1px solid var(--line);border-radius:14px;text-decoration:none;color:var(--ink)}
.contributor:hover{border-color:var(--brick)}
.contributor img{border-radius:50%;flex:none}
.contributor span{display:flex;flex-direction:column;min-width:0}
.contributor .small{color:var(--soft)}
.involve .cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}
.panel{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:24px;scroll-margin-top:16px}
.panel ol{padding-left:20px;margin:12px 0}
.panel li{margin:6px 0}
.small{font-size:14px;color:var(--soft)}
.end{padding:32px 0 56px;color:var(--soft);font-size:14px}
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <div class="brand"><img src="icon.svg" alt=""><h1>Sandpaper</h1></div>
    <p class="lede">${esc(TAGLINE)} Each entry shows the rough spot, the fix, who contributed it and when it was last checked.</p>
    <div class="actions">
      <a class="btn primary" href="${REPO}/releases/latest">Install</a>
      <a class="btn" href="#report">Report a rough spot</a>
      <a class="btn" href="#contribute">Contribute a tweak</a>
      <a class="btn" href="#contributors">Contributors</a>
    </div>
  </div>
  ${sections || '<section><p>No tweaks yet.</p></section>'}
  ${contributorsSection(tweaks)}
  <section class="involve">
    <h2>Get involved</h2>
    <div class="cols">
      <div class="panel" id="report">
        <h3>Found a rough spot?</h3>
        <p>If something on a website confuses you or slows you down, tell us. You do not need to code; a developer can build the fix.</p>
        <ol>
          <li>Open a "Rough spot" issue.</li>
          <li>Give the page address. If it needs a sign-in, describe how to get there.</li>
          <li>Say what is confusing and what you would expect.</li>
          <li>Attach a screenshot or short recording, with anything private cropped out.</li>
        </ol>
        <p><a class="btn primary" href="${REPO}/issues/new?template=rough-spot.yml">Report a rough spot</a></p>
        <p class="small">A tweak stopped working? <a href="${REPO}/issues/new?template=broken-tweak.yml">Report a broken tweak</a>.</p>
      </div>
      <div class="panel" id="contribute">
        <h3>Contribute a tweak</h3>
        <p>A tweak is a small script that fixes one rough spot on one site. A contribution includes:</p>
        <ol>
          <li>The script, in its own folder.</li>
          <li>A public demo page address where the rough spot can be seen, so the daily automated check can test it.</li>
          <li>A before image and an after image or GIF, captured from the demo page.</li>
          <li>A short description and your GitHub username, for this gallery.</li>
        </ol>
        <p>Every tweak is reviewed before it ships: no network requests, no data collection, no remote code.</p>
        <p><a class="btn" href="${REPO}/blob/main/CONTRIBUTING.md">Read the contributing guide</a></p>
      </div>
    </div>
  </section>
  <p class="end">Sandpaper collects nothing. Tweaks run only in your browser. ${tweaks.length} ${tweaks.length === 1 ? 'tweak' : 'tweaks'}. Built from the <a href="${REPO}">sandpaper-extension</a> repository.</p>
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
for (const t of tweaks) {
  for (const m of Object.values(t.media)) {
    fs.mkdirSync(path.dirname(path.join(DIST, m.out)), { recursive: true });
    fs.copyFileSync(m.src, path.join(DIST, m.out));
  }
}
fs.writeFileSync(path.join(DIST, 'index.html'), page(tweaks));
console.log(`Built site/dist with ${tweaks.length} ${tweaks.length === 1 ? 'tweak' : 'tweaks'}.`);
