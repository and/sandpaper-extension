#!/usr/bin/env node
// Writes the release notes for the current commit as Markdown, to stdout.
//
//   node tools/release-notes.js <commit-sha> [previous-tag]
//
// Hand-written highlights from release-notes/<version>.md, if that file exists, come first.
// New tweaks since the previous release get a before/after picture pair and a credit.
// Images are linked at the exact commit, so they keep showing whatever happens later.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const [sha, previous] = process.argv.slice(2);
if (!sha) { console.error('usage: release-notes.js <commit-sha> [previous-tag]'); process.exit(1); }

const ROOT = path.resolve(__dirname, '..');
const REPO = 'and/sandpaper-extension';
const GALLERY = 'https://and.github.io/sandpaper-extension/';
const SITES = JSON.parse(fs.readFileSync(path.join(ROOT, 'site', 'sites.json'), 'utf8'));
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8')).version;
const raw = (file) => `https://raw.githubusercontent.com/${REPO}/${sha}/${file}`;
const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');

// Every tweak in this build.
const tweaks = [];
for (const site of fs.readdirSync(path.join(ROOT, 'tweaks')).sort()) {
  const siteDir = path.join(ROOT, 'tweaks', site);
  if (!fs.statSync(siteDir).isDirectory()) continue;
  for (const id of fs.readdirSync(siteDir).sort()) {
    const file = path.join(siteDir, id, 'tweak.json');
    if (!fs.existsSync(file)) continue;
    tweaks.push({ site, id, dir: `tweaks/${site}/${id}`, siteName: (SITES[site] || {}).name || site, ...JSON.parse(fs.readFileSync(file, 'utf8')) });
  }
}

// What changed under tweaks/ since the previous release.
const added = new Set();
const changed = new Set();
if (previous) {
  let diff = '';
  try {
    diff = execFileSync('git', ['diff', '--name-status', `${previous}..${sha}`, '--', 'tweaks/'], { cwd: ROOT, encoding: 'utf8' });
  } catch (e) {
    console.error(`Could not compare with ${previous}; listing every tweak without a "new" section.`);
  }
  for (const line of diff.split('\n').filter(Boolean)) {
    const [status, ...files] = line.split('\t');
    const file = files[files.length - 1];
    const match = /^(tweaks\/[^/]+\/[^/]+)\/(.+)$/.exec(file);
    if (!match) continue;
    if (status === 'A' && match[2] === 'tweak.json') added.add(match[1]);
    else if (/\.(js|css)$/.test(match[2])) changed.add(match[1]);
  }
  for (const dir of added) changed.delete(dir);
} else {
  for (const t of tweaks) added.add(t.dir); // first release: everything is new
}

const out = [];
// Optional hand-written highlights for this version: release-notes/<version>.md.
// "{{assets}}" in it becomes the address of the release-notes/ folder at this commit.
const highlights = path.join(ROOT, 'release-notes', `${version}.md`);
if (fs.existsSync(highlights)) {
  out.push(fs.readFileSync(highlights, 'utf8').replace(/\{\{assets\}\}/g, raw('release-notes')).trim(), '');
}
const fresh = tweaks.filter((t) => added.has(t.dir));
const updated = tweaks.filter((t) => changed.has(t.dir));

if (fresh.length) {
  out.push(`## ${fresh.length === 1 ? 'New tweak' : `${fresh.length} new tweaks`}`, '');
  for (const t of fresh) {
    out.push(`### ${t.siteName}: ${t.title}`, '', t.fix, '');
    const media = t.media || {};
    if (media.before && media.after) {
      out.push('| The rough spot | With Sandpaper |', '| --- | --- |');
      out.push(`| <img src="${raw(`${t.dir}/${media.before}`)}" width="400" alt="Before: ${cell(t.title)}"> | <img src="${raw(`${t.dir}/${media.after}`)}" width="400" alt="After: ${cell(t.title)}"> |`, '');
    }
    if ((t.contributors || []).length) out.push(`Contributed by ${t.contributors.map((c) => '@' + c).join(', ')}`, '');
  }
}
if (updated.length) {
  out.push('## Improved', '', ...updated.map((t) => `- **${t.siteName}:** ${t.title}`), '');
}
if (!fresh.length && !updated.length && !fs.existsSync(highlights)) {
  out.push('No tweaks were added or changed in this release. See the list of changes below.', '');
}

out.push(`## All ${tweaks.length} tweak${tweaks.length === 1 ? '' : 's'} in ${version}`, '');
out.push('| Site | Tweak | What it does |', '| --- | --- | --- |');
for (const t of tweaks) {
  out.push(`| ${cell(t.siteName)} | [${cell(t.title)}](${GALLERY}#${t.site}-${t.id})${added.has(t.dir) ? ' **(new)**' : ''} | ${cell(t.fix)} |`);
}
out.push('', `See them all with before and after captures in the [gallery](${GALLERY}).`, '');

out.push('## Install', '');
out.push(`1. Download \`sandpaper-${version}.zip\` below and unzip it.`);
out.push('2. Open `chrome://extensions` and turn on Developer mode.');
out.push('3. Click "Load unpacked" and pick the unzipped folder. If you are updating, replace the old folder\'s contents and click the reload icon on the Sandpaper card.');
out.push('', 'Sandpaper collects nothing. Tweaks run only in your browser.', '');

process.stdout.write(out.join('\n'));
