// Use LinkedIn's own post menu. Never open menus just to discover saved state.
sandpaper.run('linkedin/quick-save', () => {
  const MENU = [
    '.feed-shared-control-menu__trigger',
    ':is(button, [role=button])[data-view-name="feed-control-menu"]',
    ':is(button, [role=button])[aria-label*="control menu" i]',
    ':is(button, [role=button])[aria-label*="more actions" i]',
    ':is(button, [role=button])[aria-label*="more options" i]',
    ':is(button, [role=button])[aria-label="More" i]',
    ':is(button, [role=button])[aria-label*="post options" i]',
  ].join(',');
  const SEND = ':is(a, button, [role=link], [role=button])[aria-label^="Send" i], [data-view-name="feed-send"]';
  const POST = 'article, [role="article"], .feed-shared-update-v2, [data-urn^="urn:li:activity:"], [data-view-name="feed-full-update"]';
  const ITEM = '[role="menuitem"], [role="menu"] :is(button, [role=button]), .feed-shared-control-menu__item, .artdeco-dropdown__item, [role="dialog"] :is(button, [role=button])';
  const POPUP = '[role="menu"], [role="dialog"], .artdeco-dropdown__content';
  const buttons = new WeakMap();
  let pending = null;

  // Some feeds use generated class names. Find the smallest row containing
  // both Repost and Send, stopping before we reach another post's menu.
  function locate(trigger) {
    const boundary = trigger.closest(POST);
    for (let post = trigger.parentElement; post && post !== document.body; post = post.parentElement) {
      if (post.querySelectorAll(MENU).length > 1) return;
      const row = post.querySelector('.feed-shared-social-action-bar, .social-details-social-action-bar');
      if (row) return { post, row };
      const send = post.querySelector(SEND);
      if (send) {
        for (let parent = send.parentElement; parent && parent !== post; parent = parent.parentElement) {
          if (parent.querySelector(':is(button, [role=button])[aria-label^="Repost" i], [data-view-name="feed-repost"]')) {
            return { post, row: parent };
          }
        }
      }
      if (post === boundary) return;
    }
  }

  function action(root, visible) {
    for (const item of root.querySelectorAll(ITEM)) {
      if (item.matches(':disabled, [aria-disabled="true"]')) continue;
      if (visible && !item.getClientRects().length) continue;
      const label = (item.innerText || item.textContent || item.ariaLabel || '').trim().split('\n')[0].trim();
      if (/^(un)?save( this post| post)?$/i.test(label)) {
        return { item, saved: /^unsave/i.test(label) };
      }
    }
  }

  function display(button, saved) {
    button.title = button.ariaLabel = saved ? 'Unsave post' : 'Save post';
    button.ariaPressed = String(saved);
  }

  function activate(trigger, post, button) {
    if (pending) return;
    const remove = button.ariaPressed === 'true';
    const prior = new Set([...document.querySelectorAll(POPUP)].filter((el) => el.getClientRects().length));
    const alreadyOpen = trigger.ariaExpanded === 'true' || !!action(post, true);
    button.ariaBusy = 'true';

    function finish(match) {
      clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener('pointerdown', cancel, true);
      document.removeEventListener('keydown', cancel, true);
      pending = null;
      button.removeAttribute('aria-busy');
      if (!match) return;
      // If the initial outline was stale, reveal the actual state without
      // accidentally removing a previously saved post.
      if (remove === match.saved) {
        match.item.click();
        display(button, !remove);
      } else {
        display(button, match.saved);
        trigger.click();
      }
      button.focus({ preventScroll: true });
    }

    function cancel() { finish(); }
    function check() {
      if (!trigger.isConnected || !post.contains(button) || !post.contains(trigger)) return cancel();
      const controlled = trigger.ariaControlsElements?.[0];
      let match = action(controlled || post, true);
      // LinkedIn may mount the dropdown outside the post in a portal.
      if (!match && !alreadyOpen) {
        const menus = [...document.querySelectorAll(POPUP)]
          .filter((el) => !prior.has(el) && !el.closest(POST) && el.getClientRects().length);
        if (menus.length === 1) match = action(menus[0], true);
      }
      if (match) finish(match);
    }

    const observer = new MutationObserver(check);
    const timer = setTimeout(() => {
      cancel();
      button.title = 'Use the post menu to save or unsave';
    }, 2000);
    pending = button;
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'aria-expanded'] });
    document.addEventListener('pointerdown', cancel, true);
    document.addEventListener('keydown', cancel, true);
    if (!alreadyOpen) trigger.click();
    check();
  }

  function attach(trigger) {
    const existing = buttons.get(trigger);
    if (existing?.isConnected) return;
    const found = locate(trigger);
    if (!found) return;
    const { post, row } = found;
    row.querySelector('.spqs-bookmark')?.remove();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'spqs-bookmark';
    button.innerHTML = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 21V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v17l-7-4.5Z"/></svg>';
    display(button, action(post, false)?.saved || false);
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      activate(trigger, post, button);
    });
    buttons.set(trigger, button);
    // Keep Save beside Send even when the row ends with a reaction summary.
    let anchor = row.querySelector(SEND);
    while (anchor && anchor.parentElement !== row) anchor = anchor.parentElement;
    if (anchor) anchor.after(button);
    else row.append(button);
  }

  let queued = false;
  function scan() {
    queued = false;
    if (!location.pathname.startsWith('/feed/')) return;
    for (const trigger of document.querySelectorAll(MENU)) attach(trigger);
  }
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(scan);
  }).observe(document.body, { childList: true, subtree: true });
  scan();
});
