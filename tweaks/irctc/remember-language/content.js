// IRCTC: remember the language choice.
//
// IRCTC asks "Hindi or English?" in a pop-up on every visit and never saves the answer.
// This tweak remembers the answer on this device and gives it for you next time.
// To change it later, use the site's own language link in the top bar (it reads
// "हिंदी" or "English"); the new choice is remembered too.
sandpaper.run('irctc/remember-language', () => {
  const KEY = 'sandpaper:irctc-language';
  const LABELS = { 'हिंदी': 'hi', English: 'en' };
  const label = (el) => LABELS[(el.textContent || '').trim()] || null;

  function read() {
    try {
      const value = localStorage.getItem(KEY);
      return value === 'hi' || value === 'en' ? value : null;
    } catch (e) {
      return null;
    }
  }

  function save(value) {
    try {
      localStorage.setItem(KEY, value);
    } catch (e) {
      // Storage is unavailable: the site just keeps asking, as it does without the tweak.
    }
  }

  // The language pop-up is the open dialog that holds exactly these two buttons.
  function findPrompt() {
    for (const dialog of document.querySelectorAll('p-dialog .ui-dialog')) {
      const found = {};
      for (const button of dialog.querySelectorAll('button')) {
        const lang = label(button);
        if (lang) found[lang] = button;
      }
      if (found.hi && found.en) return found;
    }
    return null;
  }

  // Remember what the user picks, in the pop-up or with the top-bar link.
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const button = target.closest('p-dialog button');
      if (button) {
        const prompt = findPrompt();
        if (prompt && (button === prompt.hi || button === prompt.en)) save(label(button));
        return;
      }
      const link = target.closest('app-header a');
      if (link && !link.closest('p-dialog') && label(link)) save(label(link));
    },
    true
  );

  // If a choice is already saved, answer the pop-up as soon as it appears.
  const saved = read();
  if (!saved) return;

  const answered = new WeakSet();
  function answer() {
    const prompt = findPrompt();
    if (!prompt || answered.has(prompt[saved])) return false;
    answered.add(prompt[saved]);
    prompt[saved].click();
    return true;
  }

  if (answer()) return;
  const observer = new MutationObserver(() => {
    if (answer()) observer.disconnect();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  // The pop-up only appears while the page starts up; stop watching after that.
  setTimeout(() => observer.disconnect(), 60000);
});
