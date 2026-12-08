# Contributing to Sandpaper

Sandpaper is a community collection of small fixes for rough spots on popular websites. There are two ways to help, and you only need to code for one of them.

## Report a rough spot (no code needed)

If something on a website confuses you or slows you down, tell us and a developer may build a tweak for it.

1. [Open a "Rough spot" issue](https://github.com/and/sandpaper-extension/issues/new?template=rough-spot.yml).
2. Say which site and page it is on. If the page can be opened without signing in, paste its address. If it needs a sign-in, describe how to get there.
3. Describe what is confusing and what you would expect instead.
4. Attach a screenshot or a short screen recording. Check it first: crop out or blur anything private, such as names, emails, account details or work documents.

If a tweak that used to work has stopped working, [open a "Broken tweak" issue](https://github.com/and/sandpaper-extension/issues/new?template=broken-tweak.yml) instead.

## Contribute a tweak

A tweak is a small content script (and optional stylesheet) that fixes one rough spot on one site.

### What to include

Every tweak lives in its own folder, `tweaks/<site>/<what-it-does>/`, with:

| File | Purpose |
| --- | --- |
| `content.js` | The fix, wrapped in `sandpaper.run('<site>/<tweak>', () => { ... });` so it runs only while the tweak is switched on. |
| `styles.css` | Optional. Prefix every class with something unique to the tweak, and start every rule from a class your script adds. |
| `tweak.json` | The gallery entry: what the rough spot is, what the fix does, who made it. |
| `media/before.*` | An image or clip of the rough spot. |
| `media/after.*` | An image, GIF or clip of the fix in action. |

You also add one block for the tweak to `content_scripts` in `manifest.json`, with `core/gate.js` listed first in `js` (leave the `version` there alone), with the narrowest `matches` that works, and one row to the tweak table in the README (site, tweak folder name in backticks, what it does).

### Users can switch your tweak off

Sandpaper has a settings page where people choose which tweaks run. Two things make that work:

- **The script runs through the gate.** `core/gate.js` loads first and provides `sandpaper.run(id, start)`. It calls `start` only if the user has not switched the tweak off. The `id` is your folder, for example `irctc/compact-header`.
- **The styles do nothing by themselves.** Chrome loads a tweak's stylesheet even when the tweak is off, so every rule must start from a class that only your script adds (for example `html.spch-compact .header-fix`). A rule such as `.header-fix { ... }` would apply regardless.

```js
sandpaper.run('example/my-tweak', () => {
  // everything the tweak does goes here
});
```

### A demo page we can test against

Give us a **public address where the rough spot can be seen**, in `demo_url`. We add it to the automated check that runs every day, so we find out when the site changes its markup or fixes the problem itself.

- Best: a page anyone can open without signing in.
- If the page needs a sign-in, still give the address and set `needs_login` to `true`. Set up a small public demo for it if you can (for example a throwaway repository), not a page from your own work.
- If no stable page exists, leave `demo_url` as `null` and explain how to reach the page in your pull request.

### How your tweak gets tested

Sites change, so every tweak needs a way to be re-checked. Give us two things:

1. **`how_to_check` in `tweak.json`:** the steps to see the tweak work on the demo page, written so that someone who has never used the site can follow them. End with what should happen. This is required.
2. **A live test, if you can:** a Playwright test at `tests/live/<site>-<tweak>.spec.js` that does those steps with the extension loaded. It runs every day against the real site and on every pull request against a stand-in page. `tests/live/README.md` shows how to write one, and the two existing tests are good starting points. If you do not write one, a maintainer writes it from your steps.

In the pull request, also say whether the demo page needs a sign-in, any setup it needs (for example a throwaway repository), and anything that makes the site hard to test automatically, such as a captcha or bot protection.

### tweak.json

```json
{
  "title": "Short name of the fix",
  "problem": "What is confusing or slow on the site today.",
  "fix": "What the tweak changes.",
  "page": "Where on the site it applies",
  "demo_url": "https://example.com/a-public-page-that-shows-it",
  "needs_login": false,
  "how_to_check": [
    "Open the demo page.",
    "Do the thing that shows the rough spot.",
    "Say what should happen now that the tweak is on."
  ],
  "stores": null,
  "contributors": ["your-github-username"],
  "status": "working",
  "last_checked": { "date": "2026-12-08", "how": "manual" },
  "media": { "before": "media/before.png", "after": "media/after.gif" }
}
```

- `contributors` are GitHub usernames. Your avatar and name appear on the tweak's card in the gallery.
- `status` is one of `unverified`, `working`, `broken` or `built-in` (the site fixed it itself).
- `last_checked` records when the tweak was last confirmed on the live site and `how`: `manual` (someone tried it) or `automated` (the live check). Leave it out only when `status` is `unverified`.
- `stores` says in words what the tweak remembers on the user's device, or is `null` (or left out) when it remembers nothing.
- `media` paths are relative to the tweak's folder. Use PNG, JPG, GIF or WebP images, or MP4 or WebM clips.

### Before and after captures

- Capture from the demo page, never from private work. The gallery is public.
- Crop to the part of the page that matters, and keep clips short (a few seconds).
- The "after" capture should show the tweak doing its job, for example a GIF of the hover.

### Rules every tweak must follow

Tweaks run inside people's signed-in pages, so every contribution is reviewed by a maintainer before it ships.

- **No network requests.** A tweak must not send or fetch anything.
- **No data collection.** Do not read, store or transmit page content, form values or anything about the user.
- **No extra permissions.** The extension asks only for `storage`, which it uses to remember which tweaks a user switched off. A tweak must not need anything more.
- **Remember only a setting the user chose.** A tweak may keep one small setting on the user's device, such as a language choice, when that is the whole point of the tweak. Say what it remembers in `stores` in `tweak.json`, keep it in the site's `localStorage` under a key that starts with `sandpaper:`, and touch nothing else in storage. The gallery shows this on the tweak's card.
- **No remote code.** Everything the tweak runs must be in this repository.
- **Narrow scope.** Match only the pages the tweak needs, and change only what it says it changes.
- **Fail quietly.** If the page does not look as expected, do nothing.

### Checking your work

```
node tools/check-tweaks.js   # checks every tweak against the rules on this page
node site/build.js           # validates every tweak.json and builds the gallery into site/dist
```

Load the repository folder as an unpacked extension (see "Working on the extension" below) and try the tweak on the demo page.

When you open a pull request, the same checks run automatically as the **Tweak check**. If it fails, open the check on the pull request to see a list of what to fix; it re-runs every time you push. A passing check does not merge the pull request: a maintainer still reads every tweak, because tweaks run inside people's signed-in pages.

### A prompt to run before you open a pull request

If you use an AI coding assistant, open it in your copy of the repository and paste this. Replace the folder on the first line with your tweak's.

```text
I am about to open a pull request that adds or changes the Sandpaper tweak in
tweaks/<site>/<tweak-name>/. Check it against this repository's rules and fix
what you can. Do not touch any other tweak.

1. Read CONTRIBUTING.md and README.md first, then the tweak's folder and manifest.json.
2. Run `node tools/check-tweaks.js` and `node site/build.js`. Fix every error they
   report, and run them again until both pass.
3. Read the tweak's script and styles line by line. Confirm it makes no network
   requests, collects or stores no data, loads no remote code, changes only what
   it says it changes, and does nothing when the page is not what it expects.
   Tell me about anything doubtful instead of quietly rewriting it.
4. Check the manifest.json block for the tweak: it must list the tweak's files and
   use the narrowest "matches" pattern that works. No new permissions.
5. Check tweak.json: title, problem and fix are clear to someone who has never
   seen the site; contributors has my GitHub username; status and last_checked
   are honest. If demo_url is missing, ask me for a public page that shows the
   rough spot. Never invent an address. Check that how_to_check lists clear
   steps ending in what should happen; draft them from the code if missing and
   ask me to confirm them. If tests/live/<site>-<tweak>.spec.js is missing,
   offer to write it, following tests/live/README.md and the existing tests.
6. Check that media/before.* and media/after.* exist and that tweak.json points
   at them. You cannot judge what the captures show, so ask me to confirm that
   they come from the demo page and contain nothing private.
7. Check the README's tweak table has a row for the tweak.
8. Draft the pull request description using .github/pull_request_template.md:
   what it changes, how to try it, and the checklist with each item ticked only
   if it is true.

Finish with a short list of what you changed, and a separate list of anything
that still needs me.
```

## Working on the extension

- **Run from source:** clone this repository and load its folder with "Load unpacked" in `chrome://extensions`. After changing a file, click the reload icon on the extension card and refresh the page.
- **Turn a tweak off:** remove its block from `manifest.json` and reload the extension.
- **Gallery:** the [gallery site](https://and.github.io/sandpaper-extension/) is built from each tweak's `tweak.json` by `node site/build.js` and published to GitHub Pages when `main` changes.
- **Releases (maintainers):** raise the version in `manifest.json` on `main`; the Release workflow then builds the zip and publishes the release by itself. Raise the middle number for a new tweak or feature (0.2.0 to 0.3.0) and the last number for a fix (0.2.0 to 0.2.1). Release notes are written for you: new tweaks appear with their before and after pictures. To add hand-written highlights for a version, create `release-notes/<version>.md`. Contributors should not change the version in their pull requests, because two pull requests that both change it will conflict.

## Licence

Sandpaper is released under the [MIT licence](LICENSE). By contributing, you agree that your contribution is released under the same licence.
