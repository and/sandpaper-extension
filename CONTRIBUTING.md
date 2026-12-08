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
| `content.js` | The fix. Wrap it in an IIFE. |
| `styles.css` | Optional. Prefix every class with something unique to the tweak. |
| `tweak.json` | The gallery entry: what the rough spot is, what the fix does, who made it. |
| `media/before.*` | An image or clip of the rough spot. |
| `media/after.*` | An image, GIF or clip of the fix in action. |

You also add one block for the tweak to `content_scripts` in `manifest.json`, with the narrowest `matches` that works, and one row to the tweak table in the README.

### A demo page we can test against

Give us a **public address where the rough spot can be seen**, in `demo_url`. We add it to the automated check that runs every day, so we find out when the site changes its markup or fixes the problem itself.

- Best: a page anyone can open without signing in.
- If the page needs a sign-in, still give the address and set `needs_login` to `true`. Set up a small public demo for it if you can (for example a throwaway repository), not a page from your own work.
- If no stable page exists, leave `demo_url` as `null` and explain how to reach the page in your pull request.

### tweak.json

```json
{
  "title": "Short name of the fix",
  "problem": "What is confusing or slow on the site today.",
  "fix": "What the tweak changes.",
  "page": "Where on the site it applies",
  "demo_url": "https://example.com/a-public-page-that-shows-it",
  "needs_login": false,
  "contributors": ["your-github-username"],
  "status": "working",
  "last_checked": { "date": "2026-12-08", "how": "manual" },
  "media": { "before": "media/before.png", "after": "media/after.gif" }
}
```

- `contributors` are GitHub usernames. Your avatar and name appear on the tweak's card in the gallery.
- `status` is one of `unverified`, `working`, `broken` or `built-in` (the site fixed it itself).
- `last_checked` records when the tweak was last confirmed on the live site and `how`: `manual` (someone tried it) or `automated` (the live check). Leave it out only when `status` is `unverified`.
- `media` paths are relative to the tweak's folder. Use PNG, JPG, GIF or WebP images, or MP4 or WebM clips.

### Before and after captures

- Capture from the demo page, never from private work. The gallery is public.
- Crop to the part of the page that matters, and keep clips short (a few seconds).
- The "after" capture should show the tweak doing its job, for example a GIF of the hover.

### Rules every tweak must follow

Tweaks run inside people's signed-in pages, so every contribution is reviewed by a maintainer before it ships.

- **No network requests.** A tweak must not send or fetch anything.
- **No data collection.** Do not read, store or transmit page content, form values or anything about the user.
- **No remote code.** Everything the tweak runs must be in this repository.
- **Narrow scope.** Match only the pages the tweak needs, and change only what it says it changes.
- **Fail quietly.** If the page does not look as expected, do nothing.

### Checking your work

```
node site/build.js    # validates every tweak.json and builds the gallery into site/dist
```

Load the repository folder as an unpacked extension (see the README), try the tweak on the demo page, then open a pull request. The pull request template lists what reviewers look for.

## Licence

Sandpaper is released under the [MIT licence](LICENSE). By contributing, you agree that your contribution is released under the same licence.
