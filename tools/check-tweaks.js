#!/usr/bin/env node
// Checks every tweak against the contribution rules in CONTRIBUTING.md.
// Run it before opening a pull request:  node tools/check-tweaks.js
// It also runs on every pull request and reports what is missing.
//
// The code scan is a first filter, not a guarantee: a maintainer still reads every tweak.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const errors = [];
const warnings = [];
const passed = [];
const add = (list, file, message, line) => list.push({ file, message, line });

// Things a tweak's script must not do, with the reason shown to the contributor.
const FORBIDDEN_JS = [
  [/\bfetch\s*\(/, 'calls fetch(): tweaks must not make network requests'],
  [/\bXMLHttpRequest\b/, 'uses XMLHttpRequest: tweaks must not make network requests'],
  [/\bWebSocket\b/, 'uses WebSocket: tweaks must not make network requests'],
  [/\bEventSource\b/, 'uses EventSource: tweaks must not make network requests'],
  [/\bsendBeacon\b/, 'uses sendBeacon: tweaks must not send data anywhere'],
  [/\beval\s*\(/, 'calls eval(): tweaks must not run code built at runtime'],
  [/\bnew\s+Function\s*\(/, 'uses new Function(): tweaks must not run code built at runtime'],
  [/\bimport\s*\(/, 'uses dynamic import(): everything a tweak runs must be in this repository'],
  [/\bimportScripts\s*\(/, 'uses importScripts(): everything a tweak runs must be in this repository'],
  [/createElement\(\s*['"`]script['"`]\s*\)/, 'creates a <script> element: tweaks must not inject scripts'],
  [/\bdocument\.cookie\b/, 'reads or writes document.cookie: tweaks must not touch cookies'],
  [/\b(sessionStorage|indexedDB)\b/, "uses sessionStorage or indexedDB: a tweak may only remember a declared setting in localStorage"],
  [/\bchrome\.(storage|cookies|tabs|webRequest|history|downloads|identity)\b/, 'uses a privileged chrome.* API: tweaks only change the page they run on'],
  [/\bnavigator\.clipboard\b/, 'uses the clipboard: tweaks must not read or write it'],
];
const FORBIDDEN_CSS = [
  [/@import\b/, 'uses @import: styles must not load anything'],
  [/url\(\s*['"]?(https?:)?\/\//, 'loads a remote resource with url(): styles must not load anything from the network'],
];
const GATE = 'core/gate.js';
const BROAD_MATCH = /^(<all_urls>|\*:\/\/\*\/\*|https?:\/\/\*\/\*|\*:\/\/\*\.?\/?\*?)$/;

function scan(file, rules) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  let clean = true;
  lines.forEach((text, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(text)) return; // comments
    for (const [re, why] of rules) {
      if (re.test(text)) { add(errors, rel(file), why, i + 1); clean = false; }
    }
  });
  return clean;
}

// ---- manifest
const manifestPath = path.join(ROOT, 'manifest.json');
let manifest;
try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch (e) {
  add(errors, 'manifest.json', `is not valid JSON: ${e.message}`);
  manifest = {};
}
// The extension itself may use "storage", to remember which tweaks the user switched off. Nothing else.
const extra = (manifest.permissions || []).filter((p) => p !== 'storage');
if (extra.length) add(errors, 'manifest.json', `adds the permission ${extra.map((p) => `"${p}"`).join(', ')}: tweaks are content scripts only and need no extra permissions. Ask a maintainer first if you believe one is needed.`);
for (const key of ['host_permissions', 'optional_permissions', 'background', 'web_accessible_resources', 'externally_connectable']) {
  const v = manifest[key];
  if (v && (!Array.isArray(v) || v.length)) add(errors, 'manifest.json', `adds "${key}": tweaks are content scripts only and need no extra permissions. Ask a maintainer first if you believe one is needed.`);
}
const blocks = manifest.content_scripts || [];
const claimed = new Map(); // file -> block
blocks.forEach((b, i) => {
  for (const f of [...(b.js || []), ...(b.css || [])]) {
    claimed.set(f, b);
    if (!fs.existsSync(path.join(ROOT, f))) add(errors, 'manifest.json', `content_scripts[${i}] points at ${f}, which does not exist`);
    if (f !== GATE && !/^tweaks\/[^/]+\/[^/]+\//.test(f)) add(errors, 'manifest.json', `content_scripts[${i}] loads ${f}: scripts and styles must live in tweaks/<site>/<tweak>/`);
  }
  if ((b.js || [])[0] !== GATE) add(errors, 'manifest.json', `content_scripts[${i}] must list "${GATE}" first in "js", so the tweak can be switched off on the settings page`);
  for (const m of b.matches || []) {
    if (BROAD_MATCH.test(m)) add(errors, 'manifest.json', `content_scripts[${i}] matches "${m}": match only the site the tweak is for`);
  }
  if (!(b.matches || []).length) add(errors, 'manifest.json', `content_scripts[${i}] has no "matches"`);
});

// ---- each tweak
const readme = fs.existsSync(path.join(ROOT, 'README.md')) ? fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8') : '';
const tweaksDir = path.join(ROOT, 'tweaks');
let count = 0;
for (const site of fs.readdirSync(tweaksDir).sort()) {
  const siteDir = path.join(tweaksDir, site);
  if (!fs.statSync(siteDir).isDirectory()) continue;
  for (const id of fs.readdirSync(siteDir).sort()) {
    const dir = path.join(siteDir, id);
    if (!fs.statSync(dir).isDirectory()) continue;
    count++;
    const where = `tweaks/${site}/${id}`;
    const before = errors.length;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) add(errors, where, 'folder name should be lowercase words joined by hyphens, like conflict-hover');

    // A tweak may remember a setting the user chose, if tweak.json says so in "stores".
    let stores = null;
    try { stores = JSON.parse(fs.readFileSync(path.join(dir, 'tweak.json'), 'utf8')).stores || null; } catch (e) { /* reported below */ }
    const scripts = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
    const styles = fs.readdirSync(dir).filter((f) => f.endsWith('.css'));
    if (!scripts.length) add(errors, where, 'has no script. A tweak needs a content.js');
    for (const f of scripts) {
      const full = path.join(dir, f);
      scan(full, FORBIDDEN_JS);
      const source = fs.readFileSync(full, 'utf8');
      if (/\blocalStorage\b/.test(source)) {
        if (!stores) {
          add(errors, `${where}/${f}`, 'uses localStorage. If the tweak needs to remember a setting the user chose, say what it remembers in tweak.json "stores"; otherwise remove it.');
        } else {
          if (!/['"`]sandpaper:[a-z0-9-]+['"`]/.test(source)) add(errors, `${where}/${f}`, "must keep what it remembers under a key that starts with 'sandpaper:', for example 'sandpaper:irctc-language'");
          if (/localStorage\s*(\[|\.(key|clear|length)\b)|Object\.(keys|entries|values)\(\s*localStorage/.test(source)) add(errors, `${where}/${f}`, "may only use getItem, setItem and removeItem on its own key, not read or clear the site's other stored data");
          add(warnings, `${where}/${f}`, `remembers something on the user's device (declared: "${stores}"). Reviewer: confirm that is all it stores.`);
        }
      }
      const body = fs.readFileSync(full, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').trim();
      const wrapper = /^sandpaper\.run\(\s*['"]([^'"]+)['"]\s*,\s*(?:async\s*)?\(\s*\)\s*=>\s*\{[\s\S]*\}\s*\)\s*;?$/.exec(body);
      if (!wrapper) add(errors, `${where}/${f}`, `must be wrapped in sandpaper.run('${site}/${id}', () => { ... }); so it runs only when the tweak is switched on`, 1);
      else if (wrapper[1] !== `${site}/${id}`) add(errors, `${where}/${f}`, `calls sandpaper.run with '${wrapper[1]}', but its folder is '${site}/${id}'. They must match.`, 1);
      if (!claimed.has(`${where}/${f}`)) add(errors, `${where}/${f}`, 'is not listed in manifest.json, so Chrome will never load it. Add a content_scripts block for the tweak.');
    }
    for (const f of styles) {
      scan(path.join(dir, f), FORBIDDEN_CSS);
      // Styles load even when a tweak is switched off, so every rule must hang off a class the script adds.
      const css = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const rule of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
        for (const selector of rule[1].split(',')) {
          const sel = selector.trim();
          if (sel && !sel.startsWith('@') && !/\.[A-Za-z_-]/.test(sel)) {
            add(errors, `${where}/${f}`, `the rule "${sel}" has no class in it, so it would apply even when the tweak is switched off. Start every rule from a class your script adds.`);
          }
        }
      }
      if (!claimed.has(`${where}/${f}`)) add(errors, `${where}/${f}`, 'is not listed in manifest.json, so Chrome will never load it.');
    }

    const jsonPath = path.join(dir, 'tweak.json');
    if (!fs.existsSync(jsonPath)) {
      add(errors, where, 'is missing tweak.json, the gallery entry (see CONTRIBUTING.md)');
    } else {
      let t = null;
      try { t = JSON.parse(fs.readFileSync(jsonPath, 'utf8')); } catch (e) { add(errors, `${where}/tweak.json`, `is not valid JSON: ${e.message}`); }
      if (t) {
        for (const slot of ['before', 'after']) {
          const m = t.media && t.media[slot];
          if (!m) add(errors, `${where}/tweak.json`, `has no "${slot}" capture. Add an image or clip under media/ and point media.${slot} at it.`);
          else if (!fs.existsSync(path.join(dir, m))) add(errors, `${where}/tweak.json`, `media.${slot} points at ${m}, which does not exist`);
          else if (fs.statSync(path.join(dir, m)).size > 3 * 1024 * 1024) add(errors, `${where}/${m}`, 'is larger than 3 MB. Crop it or shorten the clip.');
        }
        const steps = t.how_to_check;
        if (!Array.isArray(steps) || steps.length < 2 || !steps.every((s) => typeof s === 'string' && s.trim())) {
          add(errors, `${where}/tweak.json`, 'has no "how_to_check". List the steps to see the tweak work on the demo page, ending with what should happen, so it can be tested by hand and by the daily check.');
        }
        const liveTest = `tests/live/${site}-${id}.spec.js`;
        if (!fs.existsSync(path.join(ROOT, liveTest))) {
          add(warnings, `${where}/tweak.json`, `the daily check does not cover this tweak yet: there is no ${liveTest}. Add one if you can (see tests/live/README.md); otherwise a maintainer writes it from your how_to_check steps.`);
        }
        if (!('demo_url' in t)) add(errors, `${where}/tweak.json`, 'has no "demo_url". Give a public page where the rough spot can be seen, or null with an explanation in the pull request.');
        else if (t.demo_url === null) add(warnings, `${where}/tweak.json`, 'demo_url is null, so the automated check cannot test this tweak. Explain why in the pull request.');
        if (t.status === 'unverified') add(warnings, `${where}/tweak.json`, 'status is "unverified". Try the tweak on the live site and set status to "working" with a last_checked date.');
      }
    }
    if (!readme.includes('`' + id + '`')) add(errors, 'README.md', `has no row for \`${id}\` in the tweak table`);
    if (errors.length === before) passed.push(where);
  }
}

// ---- report
const fmt = (e) => `${e.file}${e.line ? ':' + e.line : ''}: ${e.message}`;
const inCI = !!process.env.GITHUB_ACTIONS;
for (const e of errors) console.log(inCI ? `::error file=${e.file}${e.line ? ',line=' + e.line : ''}::${e.message}` : `ERROR  ${fmt(e)}`);
for (const w of warnings) console.log(inCI ? `::warning file=${w.file}${w.line ? ',line=' + w.line : ''}::${w.message}` : `WARN   ${fmt(w)}`);

const summary = [];
summary.push(errors.length ? `## Tweak check: ${errors.length} thing${errors.length === 1 ? '' : 's'} to fix before this can merge` : '## Tweak check: all automatic checks passed');
summary.push('');
if (errors.length) { summary.push('### Must fix', ...errors.map((e) => `- \`${e.file}${e.line ? ':' + e.line : ''}\` ${e.message}`), ''); }
if (warnings.length) { summary.push('### Worth a look', ...warnings.map((w) => `- \`${w.file}\` ${w.message}`), ''); }
if (passed.length) { summary.push('### Passed', ...passed.map((p) => `- \`${p}\``), ''); }
summary.push(errors.length
  ? 'Fix the items above and push again; this check re-runs on every push. Run `node tools/check-tweaks.js` locally to see the same list.'
  : 'A maintainer still reviews every tweak by hand before it ships, because tweaks run inside people\'s signed-in pages.');
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary.join('\n') + '\n');

console.log(`\n${count} tweak${count === 1 ? '' : 's'} checked: ${errors.length} error${errors.length === 1 ? '' : 's'}, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}.`);
process.exit(errors.length ? 1 : 0);
