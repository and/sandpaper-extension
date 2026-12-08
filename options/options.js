// The settings page: every site and tweak in this build, with a switch for each.
(async () => {
  const $ = (id) => document.getElementById(id);
  $('version').textContent = `v${Sandpaper.manifest.version}`;

  const tweaks = await Sandpaper.tweaks();
  const off = await Sandpaper.disabled();
  let savedTimer;

  async function save() {
    const ok = await Sandpaper.setDisabled(off);
    $('saved').textContent = ok ? 'Saved. Reload open pages to apply.' : 'Could not save. Try again.';
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => { $('saved').textContent = ''; }, 4000);
  }

  function summary() {
    const on = tweaks.filter((t) => !off.has(t.id)).length;
    $('summary').textContent = `${on} of ${tweaks.length} on`;
  }

  const bySite = new Map();
  for (const tweak of tweaks) {
    if (!bySite.has(tweak.site)) bySite.set(tweak.site, []);
    bySite.get(tweak.site).push(tweak);
  }

  const rows = []; // { tweak, row, input, state }
  const groups = []; // { section, list, button, count }

  function refreshGroup(group) {
    const on = group.list.filter((t) => !off.has(t.id)).length;
    group.count.textContent = `${on} of ${group.list.length} on`;
    group.button.textContent = on === 0 ? 'Switch all on' : 'Switch all off';
  }

  function setTweak(entry, enabled) {
    if (enabled) off.delete(entry.tweak.id);
    else off.add(entry.tweak.id);
    entry.input.checked = enabled;
    entry.row.classList.toggle('off', !enabled);
    entry.state.textContent = enabled ? 'On' : 'Off';
  }

  for (const [site, list] of [...bySite.entries()].sort((a, b) => a[1][0].siteName.localeCompare(b[1][0].siteName))) {
    const section = document.createElement('section');
    section.className = 'site';
    const head = document.createElement('div');
    head.className = 'site-head';
    const name = document.createElement('h3');
    name.textContent = list[0].siteName;
    const count = document.createElement('span');
    count.className = 'count label';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'all label';
    head.append(name, count, button);
    section.append(head);
    const group = { section, list, button, count, site };
    groups.push(group);

    for (const tweak of list) {
      const row = document.createElement('div');
      row.className = 'tweak';
      const text = document.createElement('div');
      text.className = 'text';
      const title = document.createElement('strong');
      title.id = `t-${tweak.id.replace('/', '-')}`;
      title.textContent = tweak.title;
      const fix = document.createElement('p');
      fix.textContent = tweak.fix;
      text.append(title, fix);
      if (tweak.stores) {
        const stores = document.createElement('p');
        stores.className = 'stores';
        stores.textContent = `Remembers on your device: ${tweak.stores}`;
        text.append(stores);
      }
      const state = document.createElement('span');
      state.className = 'state label';
      const label = document.createElement('label');
      label.className = 'switch';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('role', 'switch');
      input.setAttribute('aria-labelledby', title.id);
      const knob = document.createElement('span');
      label.append(input, knob);
      row.append(text, state, label);
      section.append(row);

      const entry = { tweak, row, input, state, group };
      rows.push(entry);
      setTweak(entry, !off.has(tweak.id));
      input.addEventListener('change', () => {
        setTweak(entry, input.checked);
        refreshGroup(group);
        summary();
        save();
      });
    }

    button.addEventListener('click', () => {
      const turnOn = list.every((t) => off.has(t.id));
      for (const entry of rows.filter((r) => r.group === group)) setTweak(entry, turnOn);
      refreshGroup(group);
      summary();
      save();
    });
    refreshGroup(group);
    $('sites').append(section);
  }
  summary();
  if (!tweaks.length) { $('empty').hidden = false; $('empty').textContent = 'This build has no tweaks.'; }

  // ---- search: matches the site name, the tweak's title and its description
  $('search').addEventListener('input', () => {
    const words = $('search').value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const entry of rows) {
      const t = entry.tweak;
      const haystack = `${t.siteName} ${t.site} ${t.title} ${t.fix} ${t.problem}`.toLowerCase();
      const match = words.every((w) => haystack.includes(w));
      entry.row.hidden = !match;
      if (match) shown++;
    }
    for (const group of groups) group.section.hidden = rows.every((r) => r.group !== group || r.row.hidden);
    $('empty').hidden = shown > 0 || !tweaks.length;
  });
})();
