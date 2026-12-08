// Conflict Hover Preview
// Hovering "Accept current change" / "Accept incoming change" / "Accept both changes"
// in GitHub's web conflict editor tints the lines that will be KEPT (green) and the
// lines that will be REMOVED (red, struck through). Marker lines are always removed.
sandpaper.run('github/conflict-hover', () => {
  const LABEL = /^accept\s+(current|incoming|both)\s+changes?$/i;
  const LINE_SELECTOR = ".CodeMirror-line, .cm-line"; // CodeMirror 5 and 6
  const EDITOR_SELECTOR = ".CodeMirror, .cm-editor";
  const KEEP = "chp-keep";
  const DROP = "chp-drop";
  const MARKER = "chp-marker";
  const ACTIVE = "chp-active-button";

  let activeButton = null;
  let touched = [];

  // Zero-width characters CodeMirror may put in empty lines.
  const lineText = (el) => el.textContent.replace(/[​‌﻿]/g, "");

  // Returns { el, kind } if the event target is (inside) one of the three links.
  function findButton(target) {
    let el = target instanceof Element ? target : target && target.parentElement;
    for (let i = 0; el && i < 4; i++, el = el.parentElement) {
      const m = LABEL.exec((el.textContent || "").trim());
      if (m) return { el, kind: m[1].toLowerCase() };
    }
    return null;
  }

  // Finds the conflict block that starts right after the button.
  function findConflict(button) {
    const editor = button.closest(EDITOR_SELECTOR) || document;
    const lines = [...editor.querySelectorAll(LINE_SELECTOR)];

    // First rendered line that comes after the button in document order.
    let i = lines.findIndex(
      (l) => button.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    if (i === -1) return null;
    // The button row sits directly above the <<<<<<< line; allow a little slack.
    const limit = Math.min(lines.length, i + 3);
    while (i < limit && !lineText(lines[i]).startsWith("<<<<<<<")) i++;
    if (i >= limit) return null;

    const out = { markers: [lines[i]], current: [], incoming: [] };
    let side = "current";
    for (let j = i + 1; j < lines.length; j++) {
      const text = lineText(lines[j]);
      if (text.startsWith(">>>>>>>")) {
        out.markers.push(lines[j]);
        break;
      }
      if (side === "current" && /^=======\s*$/.test(text)) {
        out.markers.push(lines[j]);
        side = "incoming";
        continue;
      }
      if (text.startsWith("<<<<<<<")) break; // ran into the next conflict
      out[side].push(lines[j]);
    }
    return out;
  }

  function mark(els, cls) {
    for (const el of els) {
      el.classList.add(cls);
      touched.push(el);
    }
  }

  function clear() {
    for (const el of touched) el.classList.remove(KEEP, DROP, MARKER);
    touched = [];
    if (activeButton) activeButton.classList.remove(ACTIVE);
    activeButton = null;
  }

  function show(button, kind) {
    clear();
    const conflict = findConflict(button);
    if (!conflict) return;
    activeButton = button;
    button.classList.add(ACTIVE);
    mark(conflict.markers, MARKER);
    mark(conflict.current, kind === "incoming" ? DROP : KEEP);
    mark(conflict.incoming, kind === "current" ? DROP : KEEP);
  }

  function onEnter(e) {
    const hit = findButton(e.target);
    if (!hit) return;
    if (hit.el === activeButton) return;
    show(hit.el, hit.kind);
  }

  function onLeave(e) {
    if (!activeButton) return;
    const to = e.relatedTarget;
    if (to instanceof Node && activeButton.contains(to)) return;
    const hit = to && findButton(to);
    if (hit && hit.el === activeButton) return;
    clear();
  }

  document.addEventListener("mouseover", onEnter, true);
  document.addEventListener("mouseout", onLeave, true);
  document.addEventListener("focusin", onEnter, true);
  document.addEventListener("focusout", onLeave, true);
  // After a click the editor rewrites the block; drop any leftover tint.
  document.addEventListener("click", () => setTimeout(clear, 0), true);
});
