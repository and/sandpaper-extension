// IRCTC: compact header while scrolling.
//
// IRCTC's header stays pinned to the top of every page and is about 108 px tall.
// Once the page is scrolled, this tweak switches it to a single slim row (the menu
// and small logos). Scroll back to the top and the full header returns, including
// the date, text-size and language links.
sandpaper.run('irctc/compact-header', () => {
  const CLASS = 'spch-compact';
  const ENTER = 80; // scroll past this to go compact
  const LEAVE = 20; // scroll back above this to restore; the gap stops flicker
  let compact = false;
  let queued = false;

  function update() {
    queued = false;
    if (!document.querySelector('.header-fix app-header')) return; // not the header we know: do nothing
    const y = window.scrollY;
    const next = compact ? y > LEAVE : y > ENTER;
    if (next === compact) return;
    compact = next;
    document.documentElement.classList.toggle(CLASS, compact);
  }

  window.addEventListener(
    'scroll',
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    },
    { passive: true }
  );
  update();
});
