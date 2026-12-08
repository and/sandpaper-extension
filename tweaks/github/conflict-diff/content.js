// Conflict Differences
// Adds a "Show differences" link beside GitHub's "Accept ..." links in the web conflict
// editor. Clicking it dims the lines that are the same on both sides of a conflict and
// highlights only the words that differ, so near-identical blocks can be told apart at a
// glance. It only highlights: it never picks a side or edits the file.
sandpaper.run('github/conflict-diff', () => {
  const BOTH = /^accept\s+both\s+changes?$/i;
  const LINE_SELECTOR = '.CodeMirror-line, .cm-line'; // CodeMirror 5 and 6
  const EDITOR_SELECTOR = '.CodeMirror, .cm-editor';
  const ON = 'spcd-on'; // on <html> while differences are shown
  const TOGGLE = 'spcd-toggle';
  const SUMMARY = 'spcd-summary';
  const SAME = 'spcd-same';
  const CHANGED = 'spcd-changed';
  const ONLY = 'spcd-only';
  const canHighlight = typeof Highlight === 'function' && typeof CSS !== 'undefined' && !!CSS.highlights;

  let on = false;
  let touched = [];
  let scheduled = false;

  // ---- finding things in the editor

  // The "Accept both changes" control of every conflict that is currently rendered.
  function bothButtons() {
    const selector = EDITOR_SELECTOR.split(',').flatMap((e) => [`${e.trim()} button`, `${e.trim()} a`]).join(', ');
    return [...document.querySelectorAll(selector)]
      .filter((el) => BOTH.test((el.textContent || '').trim()));
  }

  // The conflict block that starts right after the given control.
  function findConflict(button) {
    const editor = button.closest(EDITOR_SELECTOR) || document;
    const lines = [...editor.querySelectorAll(LINE_SELECTOR)];
    let i = lines.findIndex((l) => button.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (i === -1) return null;
    const limit = Math.min(lines.length, i + 3);
    while (i < limit && !lines[i].textContent.startsWith('<<<<<<<')) i++;
    if (i >= limit) return null;

    const out = { current: [], incoming: [], complete: false };
    let side = 'current';
    for (let j = i + 1; j < lines.length; j++) {
      const text = lines[j].textContent;
      if (text.startsWith('>>>>>>>')) { out.complete = true; break; }
      if (side === 'current' && /^=======\s*$/.test(text)) { side = 'incoming'; continue; }
      if (text.startsWith('<<<<<<<')) break; // ran into the next conflict
      out[side].push(lines[j]);
    }
    return out;
  }

  // ---- comparing

  // Longest common subsequence. Returns, for each item of a and of b, whether it is shared.
  function common(a, b) {
    const n = a.length, m = b.length;
    const inA = new Array(n).fill(false), inB = new Array(m).fill(false);
    if (n * m > 400000) { // very long lines: settle for the shared start and end
      let s = 0;
      while (s < n && s < m && a[s] === b[s]) { inA[s] = inB[s] = true; s++; }
      let e = 0;
      while (e < n - s && e < m - s && a[n - 1 - e] === b[m - 1 - e]) { inA[n - 1 - e] = inB[m - 1 - e] = true; e++; }
      return { inA, inB };
    }
    const table = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
      }
    }
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { inA[i] = inB[j] = true; i++; j++; }
      else if (table[i + 1][j] >= table[i][j + 1]) i++;
      else j++;
    }
    return { inA, inB };
  }

  // Pairs up the lines of the two sides: identical lines anchor the pairing, and the lines
  // left between two anchors are paired in order. Whatever has no partner exists on one side only.
  function pairLines(current, incoming) {
    const a = current.map((l) => l.textContent), b = incoming.map((l) => l.textContent);
    const { inA, inB } = common(a, b);
    const rows = [];
    let i = 0, j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && inA[i] && inB[j]) { rows.push({ kind: 'same', cur: current[i++], inc: incoming[j++] }); continue; }
      const gapA = [], gapB = [];
      while (i < a.length && !inA[i]) gapA.push(current[i++]);
      while (j < b.length && !inB[j]) gapB.push(incoming[j++]);
      const shared = Math.min(gapA.length, gapB.length);
      for (let k = 0; k < shared; k++) rows.push({ kind: 'changed', cur: gapA[k], inc: gapB[k] });
      for (let k = shared; k < gapA.length; k++) rows.push({ kind: 'only', cur: gapA[k] });
      for (let k = shared; k < gapB.length; k++) rows.push({ kind: 'only', inc: gapB[k] });
      if (!gapA.length && !gapB.length) break; // cannot happen, but never loop forever
    }
    return rows;
  }

  // Words, runs of spaces, and single punctuation marks, each with where it starts.
  function tokens(text) {
    const out = [];
    const re = /\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu;
    let m;
    while ((m = re.exec(text))) out.push({ text: m[0], start: m.index, end: m.index + m[0].length });
    return out;
  }

  // The stretches of a line that are not shared with its partner, as [start, end) offsets.
  function differingSpans(toks, shared) {
    const spans = [];
    for (let k = 0; k < toks.length; k++) {
      if (shared[k]) continue;
      const last = spans[spans.length - 1];
      if (last && last.end === toks[k].start) last.end = toks[k].end;
      else spans.push({ start: toks[k].start, end: toks[k].end });
    }
    // A span that is only spaces is not worth pointing at.
    return spans.filter((span) => toks.some((t) => t.start >= span.start && t.end <= span.end && /\S/.test(t.text)));
  }

  // Turns text offsets within a line into DOM ranges, without changing the DOM.
  function toRanges(line, spans) {
    const ranges = [];
    if (!spans.length) return ranges;
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let pos = 0, node;
    while ((node = walker.nextNode())) { nodes.push({ node, start: pos, end: pos + node.data.length }); pos += node.data.length; }
    const locate = (offset, atEnd) => {
      for (const n of nodes) {
        if (offset < n.end || (atEnd && offset === n.end)) return { node: n.node, offset: offset - n.start };
      }
      return null;
    };
    for (const span of spans) {
      const from = locate(span.start, false), to = locate(span.end, true);
      if (!from || !to) continue;
      const range = document.createRange();
      range.setStart(from.node, from.offset);
      range.setEnd(to.node, to.offset);
      ranges.push(range);
    }
    return ranges;
  }

  // ---- showing

  function clear() {
    for (const el of touched) el.classList.remove(SAME, CHANGED, ONLY);
    touched = [];
    if (canHighlight) { CSS.highlights.delete('spcd-current'); CSS.highlights.delete('spcd-incoming'); }
  }

  function mark(el, cls) {
    if (!el) return;
    el.classList.add(cls);
    touched.push(el);
  }

  function setText(el, text) {
    if (el && el.textContent !== text) el.textContent = text; // only touch the page when something changed
  }

  function render() {
    clear();
    document.documentElement.classList.toggle(ON, on);
    const curRanges = [], incRanges = [];
    for (const toggle of document.querySelectorAll(`.${TOGGLE}`)) {
      const summary = toggle.nextElementSibling && toggle.nextElementSibling.classList.contains(SUMMARY) ? toggle.nextElementSibling : null;
      setText(toggle, on ? 'Hide differences' : 'Show differences');
      toggle.setAttribute('aria-pressed', String(on));
      if (!on) { setText(summary, ''); continue; }
      const both = bothButtons().find((b) => b.parentElement === toggle.parentElement);
      const conflict = both && findConflict(both);
      if (!conflict) { setText(summary, ''); continue; }
      if (!conflict.complete) { setText(summary, 'Scroll down to load the whole conflict'); continue; }
      const rows = pairLines(conflict.current, conflict.incoming);
      let differ = 0;
      for (const row of rows) {
        if (row.kind === 'same') { mark(row.cur, SAME); mark(row.inc, SAME); continue; }
        differ++;
        if (row.kind === 'only') {
          const line = row.cur || row.inc;
          mark(line, ONLY);
          (row.cur ? curRanges : incRanges).push(...toRanges(line, [{ start: 0, end: line.textContent.length }]));
          continue;
        }
        mark(row.cur, CHANGED); mark(row.inc, CHANGED);
        const ta = tokens(row.cur.textContent), tb = tokens(row.inc.textContent);
        const { inA, inB } = common(ta.map((t) => t.text), tb.map((t) => t.text));
        curRanges.push(...toRanges(row.cur, differingSpans(ta, inA)));
        incRanges.push(...toRanges(row.inc, differingSpans(tb, inB)));
      }
      setText(summary, differ === 0
        ? 'Both sides are identical'
        : `${differ} of ${rows.length} ${rows.length === 1 ? 'line differs' : 'lines differ'}`);
    }
    if (on && canHighlight) {
      CSS.highlights.set('spcd-current', new Highlight(...curRanges));
      CSS.highlights.set('spcd-incoming', new Highlight(...incRanges));
    }
  }

  // Puts a "Show differences" link after each "Accept both changes".
  function addLinks() {
    for (const both of bothButtons()) {
      const parent = both.parentElement;
      if (!parent || parent.querySelector(`.${TOGGLE}`)) continue;
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = `${both.tagName === 'BUTTON' ? both.className : 'btn-link'} ${TOGGLE}`.trim();
      toggle.textContent = 'Show differences';
      toggle.title = 'Sandpaper: highlight what differs between the two sides. Changes nothing in the file.';
      const summary = document.createElement('span');
      summary.className = SUMMARY;
      summary.setAttribute('aria-live', 'polite');
      both.after(document.createTextNode(' | '), toggle, summary);
    }
  }

  function refresh() {
    scheduled = false;
    addLinks();
    render();
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(refresh);
  }

  document.addEventListener('click', (event) => {
    const toggle = event.target instanceof Element && event.target.closest(`.${TOGGLE}`);
    if (!toggle) return;
    event.preventDefault();
    event.stopPropagation();
    on = !on;
    render();
  }, true);

  // The editor redraws lines as you scroll and after an "Accept" click.
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  schedule();
});
